import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { QuotaService } from '../billing/quota.service';
import { CreateEnvelopeDto } from './dto/create-envelope.dto';
import { VoidEnvelopeDto } from './dto/void-envelope.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction, BodyBlock } from '@signdoc/shared';
import { renderBodyBlocksToHtml } from '../../common/utils/block-renderer';
import { NotificationsService } from '../notifications/notifications.service';
import {
  buildHostedSigningPath,
  buildTenantSigningLink,
  validateSigningPathTemplate,
} from '../signing/signing-redirect.util';

const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['SENT', 'VOIDED'],
  SENT: ['DELIVERED', 'VOIDED', 'EXPIRED'],
  DELIVERED: ['IN_PROGRESS', 'VOIDED', 'EXPIRED'],
  IN_PROGRESS: ['COMPLETED', 'DECLINED', 'VOIDED', 'EXPIRED'],
  COMPLETED: [],
  DECLINED: [],
  VOIDED: [],
  EXPIRED: [],
};

/** Resolve effective HTML: prefer builderHtml, fall back to rendering bodyBlocks */
function resolveBuilderHtml(version: {
  builderHtml?: string | null;
  bodyBlocks?: unknown;
}): string | null {
  if (version.builderHtml) return version.builderHtml;
  if (version.bodyBlocks && Array.isArray(version.bodyBlocks) && version.bodyBlocks.length > 0) {
    return renderBodyBlocksToHtml(version.bodyBlocks as BodyBlock[]);
  }
  return null;
}

function decryptSignatureData(encryptedStr: string): string {
  const secret =
    process.env.SIGNATURE_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'default-dev-key-change-in-production';
  const key = crypto.createHash('sha256').update(secret).digest();
  const [ivB64, tagB64, ciphertext] = encryptedStr.split(':');
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(ciphertext, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

@Injectable()
export class EnvelopesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly notificationsService: NotificationsService,
    private readonly storageService: StorageService,
    private readonly eventEmitter: EventEmitter2,
    private readonly quotaService: QuotaService,
  ) {}

  async create(tenantId: string, userId: string, dto: CreateEnvelopeDto) {
    await this.quotaService.checkEnvelopeQuota(tenantId);
    return this.prisma.$transaction(async (tx) => {
      const envelope = await tx.envelope.create({
        data: {
          tenantId,
          templateId: dto.templateId,
          subject: dto.subject,
          message: dto.message,
          signingRedirectPath: validateSigningPathTemplate(dto.signingRedirectPath),
          createdById: userId,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
          variables: dto.variables ? (dto.variables as any) : undefined,
        },
      });

      if (dto.recipients?.length) {
        await tx.envelopeRecipient.createMany({
          data: dto.recipients.map((r) => ({
            envelopeId: envelope.id,
            email: r.email,
            name: r.name,
            recipientType: (r.recipientType || 'SIGNER') as any,
            recipientRole: r.recipientRole,
            routingOrder: r.routingOrder || 1,
          })),
        });
      }

      // Link the template's document to the envelope so signers can access it
      if (dto.templateId) {
        // First try to find a version with a real PDF asset
        let templateVersion = await tx.templateVersion.findFirst({
          where: { templateId: dto.templateId, documentAssetId: { not: null } },
          orderBy: [{ isPublished: 'desc' }, { version: 'desc' }],
        });

        if (templateVersion?.documentAssetId) {
          await tx.envelopeDocument.create({
            data: {
              envelopeId: envelope.id,
              templateVersionId: templateVersion.id,
              sourceAssetId: templateVersion.documentAssetId,
              orderIndex: 0,
            },
          });
        } else {
          // BUILDER mode: no PDF asset — create a placeholder DocumentAsset + EnvelopeDocument
          // so FieldValue records can reference a valid envelopeDocumentId
          const builderVersion = await tx.templateVersion.findFirst({
            where: {
              templateId: dto.templateId,
              renderingMode: 'BUILDER',
            },
            orderBy: [{ isPublished: 'desc' }, { version: 'desc' }],
          });

          const resolvedHtml = builderVersion ? resolveBuilderHtml(builderVersion) : null;
          if (builderVersion && resolvedHtml) {
            const htmlContent = resolvedHtml;
            const placeholderAsset = await tx.documentAsset.create({
              data: {
                tenantId,
                originalFileName: `builder-${builderVersion.id}.html`,
                storagePath: `builder-placeholder/${builderVersion.id}`,
                mimeType: 'text/html',
                fileSize: Buffer.byteLength(htmlContent, 'utf8'),
                checksum: crypto.createHash('sha256').update(htmlContent).digest('hex'),
                uploadedById: userId,
              },
            });

            await tx.envelopeDocument.create({
              data: {
                envelopeId: envelope.id,
                templateVersionId: builderVersion.id,
                sourceAssetId: placeholderAsset.id,
                orderIndex: 0,
              },
            });
          }
        }
      }

      return tx.envelope.findFirstOrThrow({
        where: { id: envelope.id, tenantId, deletedAt: null },
        include: {
          recipients: { orderBy: { routingOrder: 'asc' } },
          documents: { include: { sourceAsset: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          template: { select: { id: true, name: true } },
        },
      });
    });
  }

  async findAll(tenantId: string, query: PaginationDto) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      deletedAt: null,
      ...(search && {
        OR: [
          { subject: { contains: search, mode: 'insensitive' } },
          { recipients: { some: { email: { contains: search, mode: 'insensitive' } } } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.envelope.findMany({
        where,
        include: {
          recipients: true,
          createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          template: { select: { id: true, name: true } },
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.envelope.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async findById(tenantId: string, envelopeId: string) {
    const envelope = await this.prisma.envelope.findFirst({
      where: { id: envelopeId, tenantId, deletedAt: null },
      include: {
        recipients: { orderBy: { routingOrder: 'asc' } },
        documents: { include: { sourceAsset: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        template: { select: { id: true, name: true } },
      },
    });

    if (!envelope) {
      throw new NotFoundException('Envelope not found');
    }

    return envelope;
  }

  async send(tenantId: string, envelopeId: string) {
    const envelope = await this.findById(tenantId, envelopeId);
    this.validateStatusTransition(envelope.status, 'SENT');

    if (!envelope.recipients.length) {
      throw new BadRequestException('Envelope must have at least one recipient');
    }

    const signerExpiration = this.config.get<string>('SIGNER_TOKEN_EXPIRATION', '72h');
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        publicAppBaseUrl: true,
        signingRedirectBaseUrl: true,
        allowedSigningRedirectOrigin: true,
        defaultSigningPathTemplate: true,
      },
    });

    // Generate signer tokens for each recipient
    for (const recipient of envelope.recipients) {
      const token = crypto.randomBytes(32).toString('hex');
      const redirectToken = `redir_${crypto.randomBytes(24).toString('hex')}`;
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + this.parseHours(signerExpiration));

      await this.prisma.envelopeRecipient.update({
        where: { id: recipient.id },
        data: {
          accessToken: token,
          redirectToken,
          tokenExpiresAt: expiresAt,
          redirectTokenExpiresAt: expiresAt,
          status: 'SENT',
        },
      });
    }

    // --- Resolve variable fields: inject prefill values as FieldValue records ---
    const variables = envelope.variables as Record<string, string> | null;
    if (variables && typeof variables === 'object' && Object.keys(variables).length > 0) {
      // Get all envelope documents with their template versions and variable fields
      const envDocs = await this.prisma.envelopeDocument.findMany({
        where: { envelopeId },
        include: {
          templateVersion: {
            include: {
              fields: { where: { fieldType: 'VARIABLE' } },
            },
          },
        },
      });

      // Get recipients for this envelope (freshly queried to get IDs)
      const recipients = await this.prisma.envelopeRecipient.findMany({
        where: { envelopeId },
      });

      for (const doc of envDocs) {
        const variableFields = doc.templateVersion?.fields ?? [];
        for (const field of variableFields) {
          if (!field.variableKey || !(field.variableKey in variables)) continue;

          // Find matching recipients by recipientRole
          const matchingRecipients = recipients.filter(
            (r) => r.recipientRole === field.recipientRole,
          );

          for (const recipient of matchingRecipients) {
            await this.prisma.fieldValue.create({
              data: {
                envelopeDocumentId: doc.id,
                recipientId: recipient.id,
                templateFieldId: field.id,
                fieldType: 'VARIABLE',
                pageNumber: field.pageNumber,
                x: field.x,
                y: field.y,
                width: field.width,
                height: field.height,
                normalizedX: field.normalizedX,
                normalizedY: field.normalizedY,
                normalizedWidth: field.normalizedWidth,
                normalizedHeight: field.normalizedHeight,
                value: variables[field.variableKey],
              },
            });
          }
        }
      }
    }

    // ── Generate PDF for BUILDER mode documents ──
    // Converts the builder HTML to a real PDF so the signing page can render
    // it on canvas via pdf.js, ensuring pixel-perfect consistency with download.
    const envelopeDocs = await this.prisma.envelopeDocument.findMany({
      where: { envelopeId },
      include: { sourceAsset: true, templateVersion: true },
    });

    for (const doc of envelopeDocs) {
      if (!doc.sourceAsset?.storagePath.startsWith('builder-placeholder/')) continue;
      const effectiveHtml = doc.templateVersion ? resolveBuilderHtml(doc.templateVersion) : null;
      if (!effectiveHtml) continue;

      const layoutCfg = (doc.templateVersion as any)?.layoutConfig as Record<string, any> | null;
      const docMargins = layoutCfg?.margins as
        | { top: number; right: number; bottom: number; left: number }
        | undefined;
      const pdfBuffer = await this.convertBuilderHtmlToPdf(effectiveHtml, docMargins, {
        header: doc.templateVersion?.headerConfig as Record<string, unknown> | null,
        footer: doc.templateVersion?.footerConfig as Record<string, unknown> | null,
      });

      // Save the PDF to storage
      const filename = `builder-${doc.id}-${Date.now()}.pdf`;
      const storagePath = await this.storageService.saveFile(
        tenantId,
        'documents',
        filename,
        pdfBuffer,
      );

      // Extract page metadata from the generated PDF
      const { PDFDocument: PDFDoc } = await import('pdf-lib');
      const pdfDoc = await PDFDoc.load(pdfBuffer);
      const pageCount = pdfDoc.getPageCount();
      const pageMeta: Array<{ pageNumber: number; width: number; height: number }> = [];
      for (let i = 0; i < pageCount; i++) {
        const pg = pdfDoc.getPage(i);
        const { width, height } = pg.getSize();
        pageMeta.push({ pageNumber: i + 1, width, height });
      }

      // Update the placeholder DocumentAsset to point to the real PDF
      await this.prisma.documentAsset.update({
        where: { id: doc.sourceAsset.id },
        data: {
          storagePath,
          mimeType: 'application/pdf',
          fileSize: pdfBuffer.length,
          checksum: crypto.createHash('sha256').update(pdfBuffer).digest('hex'),
          pageCount,
          pageMeta: pageMeta as any,
          originalFileName: filename,
        },
      });
    }

    const updated = await this.prisma.envelope.update({
      where: { id: envelopeId },
      data: {
        status: 'SENT',
        sentAt: new Date(),
      },
      include: { recipients: true },
    });

    // Audit
    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.ENVELOPE_SENT,
        resourceType: 'envelope',
        resourceId: envelopeId,
      },
    });

    for (const recipient of updated.recipients) {
      if (!recipient.accessToken || !recipient.redirectToken) {
        throw new BadRequestException('Recipient signing tokens are unavailable');
      }

      const actionUrl = buildTenantSigningLink({
        fallbackBaseUrl: this.config.get<string>('APP_WEB_URL', 'http://localhost:5173'),
        hostedSigningPath: buildHostedSigningPath(recipient.redirectToken),
        tenantBaseUrl: tenant?.signingRedirectBaseUrl || tenant?.publicAppBaseUrl,
        allowedOrigin: tenant?.allowedSigningRedirectOrigin,
        pathTemplate: envelope.signingRedirectPath || tenant?.defaultSigningPathTemplate,
        redirectToken: recipient.redirectToken,
        envelopeId,
        recipientId: recipient.id,
        recipientRole: recipient.recipientRole,
      });

      await this.notificationsService.sendEnvelopeSentNotification(
        tenantId,
        recipient.email,
        updated.subject,
        actionUrl,
        recipient.recipientType === 'APPROVER' ? 'Review Request' : 'Review and Sign',
        {
          envelopeId,
          recipientId: recipient.id,
          recipientRole: recipient.recipientRole,
          actionUrl,
          redirectMode:
            tenant?.signingRedirectBaseUrl || tenant?.publicAppBaseUrl
              ? 'tenant-domain'
              : 'hosted-default',
        },
      );
    }

    this.eventEmitter.emit('envelope.sent', {
      tenantId,
      event: 'envelope.sent',
      data: { envelopeId, subject: updated.subject, recipientCount: updated.recipients.length },
    });

    return updated;
  }

  private parseHours(exp: string): number {
    const match = exp.match(/^(\d+)(h|d)$/);
    if (!match) return 72;
    const value = parseInt(match[1], 10);
    return match[2] === 'd' ? value * 24 : value;
  }

  async void(tenantId: string, envelopeId: string, dto: VoidEnvelopeDto) {
    const envelope = await this.findById(tenantId, envelopeId);
    this.validateStatusTransition(envelope.status, 'VOIDED');

    const updated = await this.prisma.envelope.update({
      where: { id: envelopeId },
      data: {
        status: 'VOIDED',
        voidedAt: new Date(),
        voidReason: dto.reason,
        recipients: {
          updateMany: {
            where: { envelopeId, status: { notIn: ['COMPLETED', 'DECLINED'] } },
            data: { status: 'VOIDED' },
          },
        },
      },
      include: { recipients: true },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.ENVELOPE_VOIDED,
        resourceType: 'envelope',
        resourceId: envelopeId,
        metadata: { reason: dto.reason },
      },
    });

    this.eventEmitter.emit('envelope.voided', {
      tenantId,
      event: 'envelope.voided',
      data: { envelopeId, reason: dto.reason },
    });

    return updated;
  }

  async remind(tenantId: string, envelopeId: string) {
    const envelope = await this.findById(tenantId, envelopeId);
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      select: {
        publicAppBaseUrl: true,
        signingRedirectBaseUrl: true,
        allowedSigningRedirectOrigin: true,
        defaultSigningPathTemplate: true,
      },
    });

    if (!['SENT', 'DELIVERED', 'IN_PROGRESS'].includes(envelope.status)) {
      throw new BadRequestException('Cannot send reminders for this envelope status');
    }

    // Send reminder notifications to pending recipients
    const pendingRecipients = envelope.recipients.filter(
      (r: any) => !['COMPLETED', 'DECLINED', 'VOIDED'].includes(r.status),
    );

    for (const recipient of pendingRecipients) {
      let accessToken = recipient.accessToken;
      let redirectToken = recipient.redirectToken;

      if (!accessToken || !redirectToken) {
        accessToken = crypto.randomBytes(32).toString('hex');
        redirectToken = `redir_${crypto.randomBytes(24).toString('hex')}`;
        const expiresAt = envelope.expiresAt
          ? new Date(envelope.expiresAt)
          : new Date(
              Date.now() +
                this.parseHours(this.config.get<string>('SIGNER_TOKEN_EXPIRATION', '72h')) *
                  60 *
                  60 *
                  1000,
            );

        await this.prisma.envelopeRecipient.update({
          where: { id: recipient.id },
          data: {
            accessToken,
            redirectToken,
            tokenExpiresAt: expiresAt,
            redirectTokenExpiresAt: expiresAt,
          },
        });
      }

      const actionUrl = buildTenantSigningLink({
        fallbackBaseUrl: this.config.get<string>('APP_WEB_URL', 'http://localhost:5173'),
        hostedSigningPath: buildHostedSigningPath(redirectToken),
        tenantBaseUrl: tenant?.signingRedirectBaseUrl || tenant?.publicAppBaseUrl,
        allowedOrigin: tenant?.allowedSigningRedirectOrigin,
        pathTemplate: envelope.signingRedirectPath || tenant?.defaultSigningPathTemplate,
        redirectToken,
        envelopeId,
        recipientId: recipient.id,
        recipientRole: recipient.recipientRole,
      });

      await this.notificationsService.sendReminder(
        tenantId,
        recipient.email,
        envelope.subject,
        actionUrl,
        recipient.recipientType === 'APPROVER' ? 'Review Request' : 'Open Signing Link',
        {
          envelopeId,
          recipientId: recipient.id,
          actionUrl,
        },
      );
    }

    return { message: 'Reminders sent', envelopeId, recipientCount: pendingRecipients.length };
  }

  async complete(tenantId: string, envelopeId: string) {
    const envelope = await this.findById(tenantId, envelopeId);
    this.validateStatusTransition(envelope.status, 'COMPLETED');

    const updated = await this.prisma.envelope.update({
      where: { id: envelopeId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
      include: { recipients: true },
    });

    this.eventEmitter.emit('envelope.completed', {
      tenantId,
      event: 'envelope.completed',
      data: { envelopeId, subject: updated.subject },
    });

    return updated;
  }

  async getTimeline(tenantId: string, envelopeId: string) {
    await this.findById(tenantId, envelopeId);

    const events = await this.prisma.auditEvent.findMany({
      where: {
        tenantId,
        resourceType: 'envelope',
        resourceId: envelopeId,
      },
      orderBy: { createdAt: 'asc' },
    });

    return events;
  }

  private validateStatusTransition(currentStatus: string, targetStatus: string) {
    const allowed = VALID_STATUS_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(targetStatus)) {
      throw new BadRequestException(`Cannot transition from ${currentStatus} to ${targetStatus}`);
    }
  }

  /**
   * For BUILDER-mode templates, generate a print-ready HTML document with
   * signature images and field values overlaid at their correct positions.
   * Convert BUILDER mode HTML to a real PDF using Puppeteer.
   * Generates paginated HTML via buildSignedHtml (with empty fields),
   * renders it in a headless browser, and exports as a PDF.
   * The resulting PDF can be served to the signing page for canvas rendering.
   */
  private async convertBuilderHtmlToPdf(
    builderHtml: string,
    contentMargins?: { top: number; right: number; bottom: number; left: number },
    headerFooter?: {
      header?: Record<string, unknown> | null;
      footer?: Record<string, unknown> | null;
    },
  ): Promise<Buffer> {
    // Generate the paginated HTML shell (no field overlays — blank document)
    const html = await this.buildSignedHtml(
      builderHtml,
      [],
      new Map(),
      contentMargins,
      headerFooter,
    );

    const puppeteer = await import('puppeteer');
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
    });

    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 595, height: 842 });
      await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 });

      // Wait for the JS in buildSignedHtml to finish paginating
      await page.waitForFunction(() => (window as any).__signdocReady === true, { timeout: 30000 });

      const pdfBuffer = await page.pdf({
        width: '595px',
        height: '842px',
        printBackground: true,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
        preferCSSPageSize: true,
      });

      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  }

  /**
   *
   * CRITICAL: The signing page renders builder HTML in a div with Tailwind CSS
   * (Preflight resets + text-sm + p-8), measures scrollHeight with rAF, and
   * clips into A4 (595×842) page cards.  This method replicates that exact CSS
   * environment and uses a client-side script that waits for fonts to load
   * before measuring and generating pages.
   */
  private async buildSignedHtml(
    builderHtml: string,
    fieldValues: Array<{
      fieldType: string;
      pageNumber: number | null;
      normalizedX: number;
      normalizedY: number;
      normalizedWidth: number;
      normalizedHeight: number;
      value: string | null;
      signatureArtifactId: string | null;
    }>,
    artifactMap: Map<string, { imageData: string | null }>,
    contentMargins?: { top: number; right: number; bottom: number; left: number },
    headerFooter?: {
      header?: Record<string, unknown> | null;
      footer?: Record<string, unknown> | null;
    },
  ): Promise<string> {
    const mTop = contentMargins?.top ?? 20;
    const mRight = contentMargins?.right ?? 20;
    const mBottom = contentMargins?.bottom ?? 20;
    const mLeft = contentMargins?.left ?? 20;

    // ── Detect pre-paginated content (.page class divs) ──
    // When the builder HTML already contains <div class="page"> wrappers with
    // their own padding/min-height, the system must NOT add its own margins
    // (that would cause double padding) and must use the .page div boundaries
    // as natural page break points instead of uniform scrollHeight division.
    const hasPageDivs = /<div[^>]*class=["'][^"']*\bpage\b/i.test(builderHtml);
    const effectiveTop = hasPageDivs ? 0 : mTop;
    const effectiveRight = hasPageDivs ? 0 : mRight;
    const effectiveBottom = hasPageDivs ? 0 : mBottom;
    const effectiveLeft = hasPageDivs ? 0 : mLeft;

    // ── Extract embedded styles/fonts from the builder HTML ──
    // IMPORTANT: The signing page renders builderHtml via dangerouslySetInnerHTML.
    // The browser DOES parse <style> and <link> tags injected via innerHTML — they
    // apply globally.  The download must include them to match the signing page's
    // rendering exactly (same fonts, sizes, spacing → same scrollHeight → same pages).
    let builderStyles = '';

    // Extract <style> blocks and <link> stylesheet tags from <head> (or anywhere)
    const styleBlocks: string[] = [];
    const styleRegex = /<style[^>]*>[\s\S]*?<\/style>/gi;
    let sm: RegExpExecArray | null;
    while ((sm = styleRegex.exec(builderHtml)) !== null) {
      styleBlocks.push(sm[0]);
    }
    const linkRegex = /<link[^>]*rel=["']stylesheet["'][^>]*\/?>/gi;
    while ((sm = linkRegex.exec(builderHtml)) !== null) {
      styleBlocks.push(sm[0]);
    }
    // Also grab <link rel="preconnect"> for font domains
    const preconnectRegex = /<link[^>]*rel=["']preconnect["'][^>]*\/?>/gi;
    while ((sm = preconnectRegex.exec(builderHtml)) !== null) {
      styleBlocks.push(sm[0]);
    }
    builderStyles = styleBlocks.join('\n');

    // ── Build field overlay data for the client-side script ──
    const fieldData: Array<{
      page: number;
      left: number;
      top: number;
      width: number;
      height: number;
      html: string;
    }> = [];

    for (const fv of fieldValues) {
      const pageNum = fv.pageNumber || 1;
      const left = fv.normalizedX * 595;
      const top = fv.normalizedY * 842;
      const width = fv.normalizedWidth * 595;
      const height = fv.normalizedHeight * 842;

      const isSignature = fv.fieldType === 'SIGNATURE' || fv.fieldType === 'INITIALS';
      const artifact = fv.signatureArtifactId ? artifactMap.get(fv.signatureArtifactId) : null;

      let innerHtml = '';
      if (isSignature && artifact?.imageData) {
        try {
          const imageDataUrl = decryptSignatureData(artifact.imageData);
          innerHtml = `<img src='${imageDataUrl}' style="max-width:100%;max-height:100%;object-fit:contain;" />`;
        } catch {
          innerHtml = fv.value ? `<span class="fv-text">${this.escapeHtml(fv.value)}</span>` : '';
        }
      } else if (fv.value) {
        innerHtml = `<span class="fv-text">${this.escapeHtml(fv.value)}</span>`;
      }

      if (innerHtml) {
        fieldData.push({ page: pageNum, left, top, width, height, html: innerHtml });
      }
    }

    const fieldsJson = JSON.stringify(fieldData).replace(/<\//g, '<\\/');

    // ── Build header/footer HTML for each page ──
    const hfHeader = headerFooter?.header as Record<string, unknown> | undefined;
    const hfFooter = headerFooter?.footer as Record<string, unknown> | undefined;

    const buildBlockHtml = (
      block: Record<string, unknown>,
      pageNum: number,
      pageCount: number,
    ): string => {
      const type = block.type as string;
      const val = (block.value as string) || '';
      const align = (block.align as string) || 'left';
      const fontSize = (block.fontSize as number) || 9;
      const textAlign = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';

      let text = '';
      switch (type) {
        case 'page-number':
          if (val === 'page-only') text = 'Page ' + pageNum;
          else if (val === 'dash') text = '\\u2014 ' + pageNum + ' \\u2014';
          else text = 'Page ' + pageNum + ' of ' + pageCount;
          break;
        case 'date':
          text = val || new Date().toLocaleDateString();
          break;
        case 'divider':
          return '<hr style="border:none;border-top:0.5px solid #666;margin:4px 0;" />';
        case 'spacer':
          return '<div style="height:8px;"></div>';
        case 'logo':
          return '';
        default:
          text = val;
      }
      if (!text) return '';
      return (
        '<div style="font-size:' +
        fontSize +
        'px;text-align:' +
        textAlign +
        ';color:#26213f;line-height:1.3;">' +
        this.escapeHtml(text) +
        '</div>'
      );
    };

    const buildHeaderHtml = (pageNum: number, pageCount: number): string => {
      if (!hfHeader || !hfHeader.enabled) return '';
      const blocks = hfHeader.blocks as Record<string, unknown>[] | undefined;
      const text = hfHeader.text as string | undefined;
      let html = '';
      if (blocks && blocks.length > 0) {
        for (const blk of blocks) {
          html += buildBlockHtml(blk, pageNum, pageCount);
        }
      } else if (text) {
        html =
          '<div style="font-size:9px;text-align:center;color:#26213f;">' +
          this.escapeHtml(text) +
          '</div>';
      }
      if (!html) return '';
      const hdrZoneH = (hfHeader?.zoneHeight as number | undefined) ?? 36;
      return (
        '<div style="position:absolute;top:0;left:36px;right:36px;padding-top:8px;max-height:' +
        hdrZoneH +
        'px;overflow:hidden;">' +
        html +
        '</div>'
      );
    };

    const buildFooterHtml = (pageNum: number, pageCount: number): string => {
      if (!hfFooter || !hfFooter.enabled) return '';
      const blocks = hfFooter.blocks as Record<string, unknown>[] | undefined;
      const text = hfFooter.text as string | undefined;
      let html = '';
      if (blocks && blocks.length > 0) {
        for (const blk of blocks) {
          html += buildBlockHtml(blk, pageNum, pageCount);
        }
      } else if (text) {
        html =
          '<div style="font-size:9px;text-align:center;color:#26213f;">' +
          this.escapeHtml(text) +
          '</div>';
      }
      if (!html) return '';
      const ftrZoneH = (hfFooter?.zoneHeight as number | undefined) ?? 44;
      return (
        '<div style="position:absolute;bottom:0;left:36px;right:36px;padding-bottom:8px;max-height:' +
        ftrZoneH +
        'px;overflow:hidden;">' +
        html +
        '</div>'
      );
    };

    // Pre-build header/footer — page numbers will be resolved client-side via JS
    const hasHeader = !!(hfHeader && hfHeader.enabled);
    const hasFooter = !!(hfFooter && hfFooter.enabled);
    const headerConfigJson = hasHeader ? JSON.stringify(hfHeader).replace(/<\//g, '<\\/') : 'null';
    const footerConfigJson = hasFooter ? JSON.stringify(hfFooter).replace(/<\//g, '<\\/') : 'null';

    // ── Assemble final HTML ──
    // Include the builder's own <style>/<link> tags so the download matches
    // the signing page's rendering exactly (dangerouslySetInnerHTML keeps them).
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1024" />
<title>Signed Document</title>
<style>
/*
 * ── Tailwind v3 Preflight (full) ──
 * MUST match the signing page's @tailwind base exactly.
 */
*, ::before, ::after { box-sizing: border-box; border-width: 0; border-style: solid; border-color: #e5e7eb; }
::before, ::after { --tw-content: ''; }
html {
  line-height: 1.5;
  -webkit-text-size-adjust: 100%;
  -moz-tab-size: 4;
  tab-size: 4;
  font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
    "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif,
    "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
  font-feature-settings: normal;
  font-variation-settings: normal;
}
body { margin: 0; line-height: inherit; }
hr { height: 0; color: inherit; border-top-width: 1px; }
abbr:where([title]) { text-decoration: underline dotted; }
h1, h2, h3, h4, h5, h6 { font-size: inherit; font-weight: inherit; }
a { color: inherit; text-decoration: inherit; }
b, strong { font-weight: bolder; }
code, kbd, samp, pre {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
    "Liberation Mono", "Courier New", monospace;
  font-size: 1em;
}
small { font-size: 80%; }
sub, sup { font-size: 75%; line-height: 0; position: relative; vertical-align: baseline; }
sub { bottom: -0.25em; }
sup { top: -0.5em; }
table { text-indent: 0; border-color: inherit; border-collapse: collapse; }
button, input, optgroup, select, textarea {
  font-family: inherit; font-size: 100%; font-weight: inherit;
  line-height: inherit; color: inherit; margin: 0; padding: 0;
}
summary { display: list-item; }
blockquote, dl, dd, h1, h2, h3, h4, h5, h6, hr, figure, p, pre { margin: 0; }
fieldset { margin: 0; padding: 0; }
legend { padding: 0; }
ol, ul, menu { list-style: none; margin: 0; padding: 0; }
textarea { resize: vertical; }
input::placeholder, textarea::placeholder { opacity: 1; color: #9ca3af; }
img, svg, video, canvas, audio, iframe, embed, object { display: block; vertical-align: middle; }
img, video { max-width: 100%; height: auto; }
[hidden] { display: none; }

/*
 * ── App base styles (matches index.css :root) ──
 */
:root {
  font-family: Inter, system-ui, Avenir, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  font-weight: 400;
}

/*
 * ── builder-prose inline formatting (matches index.css .builder-prose) ──
 */
.doc-content strong, .doc-content b { font-weight: 700; }
.doc-content em, .doc-content i { font-style: italic; }
.doc-content u { text-decoration: underline; }
.doc-content s, .doc-content strike, .doc-content del { text-decoration: line-through; }
.doc-content sub { vertical-align: sub; font-size: 0.75em; }
.doc-content sup { vertical-align: super; font-size: 0.75em; }
.doc-content mark { background-color: #fef08a; padding: 0.1em 0.2em; }
.doc-content small { font-size: 0.8em; }
.doc-content code { font-family: monospace; font-size: 0.9em; }
.doc-content a { color: #2563eb; text-decoration: underline; }
.doc-content abbr[title] { text-decoration: underline dotted; cursor: help; }

/* ── Download-specific layout ── */
@page { size: 595px 842px; margin: 0; }
html, body { margin: 0; padding: 0; width: 595px; background: #fff; overflow-x: hidden; }
.doc-content {
  width: 595px;
  padding: 0px ${effectiveRight}px 0px ${effectiveLeft}px;
  font-size: 0.875rem;     /* matches Tailwind text-sm */
  line-height: 1.25rem;    /* matches Tailwind text-sm */
  color: #1f2937;          /* matches Tailwind text-gray-800 */
}
/* Normalise pre-paginated .page divs from user content */
.doc-content .page {
  page-break-after: auto !important;
  page-break-before: auto !important;
  break-after: auto !important;
  break-before: auto !important;
}
.fv-text {
  font-size: 10px;
  color: #161616;
}
.doc-content table.page-shell { background: #fff !important; }
#__loading {
  padding: 40px; text-align: center;
  font-family: Inter, system-ui, sans-serif; color: #666;
}
</style>
${builderStyles}
<style>
/* Override builder @page to enforce A4 (595×842) for print/PDF export */
@page { size: 595px 842px; margin: 0; }
/*
 * LOCK responsive overrides from the builder HTML.
 * MUST match index.css .builder-prose @media locks exactly so
 * the download HTML produces the same layout as the signing page.
 */
@media screen and (max-width: 620px) {
  .content_middle, .doc-content .content_middle { padding: 24px 40px 40px 40px !important; }
  .doc-content table.page-shell, table.page-shell {
    display: table !important; width: 100% !important; max-width: 100% !important;
  }
  .doc-content .page-shell-inner, .page-shell-inner { width: 100% !important; }
  .doc-content table[width="595"],
  .doc-content table[width="515"],
  .doc-content table[width="493"],
  table[width="595"], table[width="515"], table[width="493"] { width: 100% !important; }
  .doc-content td[width="40"], td[width="40"] { width: 40px !important; }
}
@media screen and (max-width: 480px) {
  .content_middle, .doc-content .content_middle { padding: 24px 40px 40px 40px !important; }
}
</style>
</head>
<body>
<div id="__loading">Preparing document\u2026</div>
<!-- Hidden measurement wrapper — uses the SAME layout context as page cards
     (position:relative, overflow:hidden, normal flow) so that scrollHeight
     measurement is pixel-identical to the page card content divs.
     The wrapper has height:0 and overflow:hidden to avoid visual artifacts
     while keeping the inner .doc-content fully laid out. -->
<div id="__measureWrap"
     style="position:relative;width:595px;height:0;overflow:hidden;">
  <div id="__measure" class="doc-content">
    ${builderHtml}
  </div>
</div>
<div id="__pages"></div>
<script>
(function() {
  var PAGE_H = 842;
  var PAGE_W = 595;
  var M_TOP = ${effectiveTop};
  var M_BOTTOM = ${effectiveBottom};
  var EFFECTIVE_H = PAGE_H - M_TOP - M_BOTTOM;
  var HAS_PAGE_DIVS = ${hasPageDivs ? 'true' : 'false'};
  var SIDE_MARGIN = 36;
  var headerCfg = ${headerConfigJson};
  var footerCfg = ${footerConfigJson};

  function escTxt(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function resolveBlockValue(block, pageNum, pageCount) {
    var type = block.type || '';
    var val = block.value || '';
    switch (type) {
      case 'page-number':
        if (val === 'page-only') return 'Page ' + pageNum;
        if (val === 'dash') return '\\u2014 ' + pageNum + ' \\u2014';
        return 'Page ' + pageNum + ' of ' + pageCount;
      case 'date':
        return val || new Date().toLocaleDateString();
      case 'divider':
        return '__DIVIDER__';
      case 'spacer':
        return '__SPACER__';
      case 'logo':
        return '';
      default:
        return val;
    }
  }

  function buildHfHtml(cfg, pageNum, pageCount, position) {
    if (!cfg || !cfg.enabled) return '';
    var blocks = cfg.blocks;
    var text = cfg.text;
    var parts = '';
    if (blocks && blocks.length > 0) {
      var items = position === 'footer' ? blocks.slice().reverse() : blocks;
      for (var k = 0; k < items.length; k++) {
        var blk = items[k];
        var resolved = resolveBlockValue(blk, pageNum, pageCount);
        if (resolved === '__DIVIDER__') {
          parts += '<hr style="border:none;border-top:0.5px solid #666;margin:4px 0;" />';
        } else if (resolved === '__SPACER__') {
          parts += '<div style="height:8px;"></div>';
        } else if (resolved) {
          var align = blk.align || 'left';
          var fs = blk.fontSize || 9;
          parts += '<div style="font-size:' + fs + 'px;text-align:' + align + ';color:#26213f;line-height:1.3;">' + escTxt(resolved) + '</div>';
        }
      }
    } else if (text) {
      parts = '<div style="font-size:9px;text-align:center;color:#26213f;">' + escTxt(text) + '</div>';
    }
    if (!parts) return '';
    if (position === 'header') {
      return '<div style="position:absolute;top:0;left:' + SIDE_MARGIN + 'px;right:' + SIDE_MARGIN + 'px;padding-top:8px;max-height:' + HEADER_ZONE + 'px;overflow:hidden;z-index:5;">' + parts + '</div>';
    }
    return '<div style="position:absolute;bottom:0;left:' + SIDE_MARGIN + 'px;right:' + SIDE_MARGIN + 'px;padding-bottom:8px;max-height:' + FOOTER_ZONE + 'px;overflow:hidden;z-index:5;">' + parts + '</div>';
  }

  function buildPages() {
    var measure = document.getElementById('__measure');
    var fields = ${fieldsJson};
    var container = document.getElementById('__pages');

    // Zone heights — read from config, fall back to defaults matching pagination-engine
    var HEADER_ZONE = (headerCfg && headerCfg.zoneHeight) || 36;
    var FOOTER_ZONE = (footerCfg && footerCfg.zoneHeight) || 44;
    var footerActive = !!(footerCfg && footerCfg.enabled);
    var headerActive = !!(headerCfg && headerCfg.enabled);

    // ── Strip inline .footer / .header overlay elements from builder HTML ──
    // The builder HTML's .page divs may contain their own inline footer/header
    // elements (position:absolute).  When the system renders footers/headers
    // from footerCfg/headerCfg, these inline elements cause double-rendering
    // and visual overlap.  Remove them from the measurement DOM before
    // capturing srcHtml so they don't appear in page cards.
    // TARGETED: Only remove elements that are both (a) positioned absolute/fixed
    // AND (b) have a class exactly matching 'footer' or 'header'.
    if (footerActive || headerActive) {
      var inlineHF = measure.querySelectorAll('.footer, .header');
      for (var hfi = inlineHF.length - 1; hfi >= 0; hfi--) {
        var el = inlineHF[hfi];
        var pos = el.style && el.style.position;
        var cs = window.getComputedStyle ? window.getComputedStyle(el).position : pos;
        // Only remove elements that are positioned as overlays (absolute/fixed)
        if (pos === 'absolute' || pos === 'fixed' || cs === 'absolute' || cs === 'fixed') {
          el.parentNode.removeChild(el);
        }
      }
    }

    var srcHtml = measure.innerHTML;

    // ── Helper: check forced page break markers ──
    var HEADING_TAGS = {H1:1,H2:1,H3:1,H4:1,H5:1,H6:1};
    function isForceBreak(el) {
      if (el.dataset && el.dataset.pageBreak === 'true') return true;
      if (el.className && typeof el.className === 'string' && el.className.indexOf('page-break') >= 0) return true;
      var s = el.style;
      if (s && (s.pageBreakBefore === 'always' || s.breakBefore === 'page')) return true;
      return false;
    }
    function isForceBreakAfter(el) {
      if (el.dataset && el.dataset.pageBreak === 'true') return true;
      var s = el.style;
      if (s && (s.pageBreakAfter === 'always' || s.breakAfter === 'page')) return true;
      return false;
    }
    function breakOversized(el, startY, usableH, cTop, cBottom) {
      var ofs = [], cls = [];
      var elTop = el.offsetTop, elH = el.offsetHeight;
      if (el.children.length > 1) {
        var subSY = 0;
        for (var ci = 0; ci < el.children.length; ci++) {
          var ch = el.children[ci];
          if (ch.style && (ch.style.position === 'absolute' || ch.style.position === 'fixed')) continue;
          if (ch.offsetHeight === 0) continue;
          var cRelT = ch.offsetTop - elTop;
          var cRelB = cRelT + ch.offsetHeight;
          if (cRelB - subSY > usableH) {
            if (cRelT > subSY) {
              var cH = cRelT - subSY;
              ofs.push(startY + subSY);
              cls.push({top: cTop, bottom: Math.max(cBottom, PAGE_H - cTop - cH)});
              subSY = cRelT;
            }
            while (cRelB - subSY > usableH) {
              ofs.push(startY + subSY);
              cls.push({top: cTop, bottom: cBottom});
              subSY += usableH;
            }
          }
        }
        if (subSY < elH && ofs.length > 0) {
          ofs.push(startY + subSY);
          cls.push({top: cTop, bottom: cBottom});
        }
      }
      if (ofs.length === 0) {
        var pos = 0;
        while (pos + usableH < elH) {
          ofs.push(startY + pos);
          cls.push({top: cTop, bottom: cBottom});
          pos += usableH;
        }
        if (pos < elH) {
          ofs.push(startY + pos);
          cls.push({top: cTop, bottom: cBottom});
        }
      }
      return {offsets: ofs, clips: cls};
    }

    // ── Calculate page offsets and clip regions ──
    var offsets = [];
    var clips = [];
    var pageDivs = HAS_PAGE_DIVS ? measure.querySelectorAll('.page') : null;
    if (pageDivs && pageDivs.length > 0) {
      var yOff = 0;
      for (var p = 0; p < pageDivs.length; p++) {
        var ph = pageDivs[p].offsetHeight;
        if (ph <= PAGE_H) {
          var singleClipTop = headerActive ? HEADER_ZONE : 0;
          var singleClipBottom = footerActive ? FOOTER_ZONE : 0;
          offsets.push(yOff);
          clips.push({top: singleClipTop, bottom: singleClipBottom});
        } else {
          var subClipTop = headerActive ? HEADER_ZONE : 0;
          var subClipBottom = footerActive ? FOOTER_ZONE : 25;
          var usableH = PAGE_H - subClipTop - subClipBottom;
          var pageDivTop = pageDivs[p].offsetTop;
          var subStartY = 0;
          var forceNext = false;

          // Collect visible children
          var visKids = [];
          for (var vc = 0; vc < pageDivs[p].children.length; vc++) {
            var vk = pageDivs[p].children[vc];
            if (vk.style && (vk.style.position === 'absolute' || vk.style.position === 'fixed')) continue;
            visKids.push(vk);
          }

          for (var vki = 0; vki < visKids.length; vki++) {
            var child = visKids[vki];
            if (child.offsetHeight === 0 && !isForceBreak(child)) continue;
            var relTop = child.offsetTop - pageDivTop;
            var relBottom = relTop + child.offsetHeight;

            if (forceNext || isForceBreak(child)) {
              forceNext = false;
              if (relTop > subStartY) {
                var cH = relTop - subStartY;
                offsets.push(yOff + subStartY);
                clips.push({top: subClipTop, bottom: Math.max(subClipBottom, PAGE_H - subClipTop - cH)});
              }
              subStartY = relTop;
              if (child.offsetHeight === 0) continue;
            }

            if (relBottom - subStartY > usableH) {
              if (relTop > subStartY) {
                var cH2 = relTop - subStartY;
                offsets.push(yOff + subStartY);
                clips.push({top: subClipTop, bottom: Math.max(subClipBottom, PAGE_H - subClipTop - cH2)});
                subStartY = relTop;
              }
              if (relBottom - subStartY > usableH) {
                var sub = breakOversized(child, relTop, usableH, subClipTop, subClipBottom);
                for (var si = 0; si < sub.offsets.length - 1; si++) {
                  offsets.push(yOff + sub.offsets[si]);
                  clips.push(sub.clips[si]);
                }
                if (sub.offsets.length > 0) subStartY = sub.offsets[sub.offsets.length - 1];
              }
            }

            // Heading orphan prevention
            if (HEADING_TAGS[child.tagName]) {
              var headY = relTop - subStartY;
              if (headY > usableH * 0.85 && vki + 1 < visKids.length) {
                var hcH = relTop - subStartY;
                if (hcH > 0) {
                  offsets.push(yOff + subStartY);
                  clips.push({top: subClipTop, bottom: Math.max(subClipBottom, PAGE_H - subClipTop - hcH)});
                  subStartY = relTop;
                }
              }
            }

            if (isForceBreakAfter(child)) forceNext = true;
          }
          if (subStartY < ph) {
            offsets.push(yOff + subStartY);
            clips.push({top: subClipTop, bottom: subClipBottom});
          }
        }
        yOff += ph;
      }
    } else {
      // Standard mode: clip at header/footer zone boundaries
      var clipTop = headerActive ? Math.max(M_TOP, HEADER_ZONE) : M_TOP;
      var clipBottom = footerActive ? Math.max(M_BOTTOM, FOOTER_ZONE) : M_BOTTOM;
      var standardEffH = PAGE_H - clipTop - clipBottom;
      var totalH = measure.scrollHeight;

      var blockRoot = measure;
      while (blockRoot.children.length === 1 && blockRoot.children[0].children && blockRoot.children[0].children.length > 0) {
        blockRoot = blockRoot.children[0];
      }
      var bContainerTop = blockRoot.offsetTop;
      var stdPageStartY = 0;
      var stdForceNext = false;

      // Collect visible children
      var stdKids = [];
      for (var sk = 0; sk < blockRoot.children.length; sk++) {
        var ske = blockRoot.children[sk];
        if (ske.style && (ske.style.position === 'absolute' || ske.style.position === 'fixed')) continue;
        stdKids.push(ske);
      }

      for (var ski = 0; ski < stdKids.length; ski++) {
        var bChild = stdKids[ski];
        if (bChild.offsetHeight === 0 && !isForceBreak(bChild)) continue;

        var bRelTop = bChild.offsetTop - bContainerTop;
        var bRelBottom = bRelTop + bChild.offsetHeight;

        // Forced page break
        if (stdForceNext || isForceBreak(bChild)) {
          stdForceNext = false;
          if (bRelTop > stdPageStartY) {
            var bCH = bRelTop - stdPageStartY;
            offsets.push(stdPageStartY);
            clips.push({top: clipTop, bottom: Math.max(clipBottom, PAGE_H - clipTop - bCH)});
          } else if (offsets.length === 0) {
            offsets.push(0);
            clips.push({top: clipTop, bottom: clipBottom});
          }
          stdPageStartY = bRelTop;
          if (bChild.offsetHeight === 0) continue;
        }

        if (bRelBottom - stdPageStartY > standardEffH) {
          if (bRelTop > stdPageStartY) {
            var bContentH = bRelTop - stdPageStartY;
            offsets.push(stdPageStartY);
            clips.push({top: clipTop, bottom: Math.max(clipBottom, PAGE_H - clipTop - bContentH)});
            stdPageStartY = bRelTop;
          }
          if (bRelBottom - stdPageStartY > standardEffH) {
            var bSub = breakOversized(bChild, bRelTop, standardEffH, clipTop, clipBottom);
            for (var bsi = 0; bsi < bSub.offsets.length - 1; bsi++) {
              offsets.push(bSub.offsets[bsi]);
              clips.push(bSub.clips[bsi]);
            }
            if (bSub.offsets.length > 0) stdPageStartY = bSub.offsets[bSub.offsets.length - 1];
          }
        }

        // Heading orphan prevention
        if (HEADING_TAGS[bChild.tagName]) {
          var bHeadY = bRelTop - stdPageStartY;
          if (bHeadY > standardEffH * 0.85 && ski + 1 < stdKids.length) {
            var bHCH = bRelTop - stdPageStartY;
            if (bHCH > 0) {
              offsets.push(stdPageStartY);
              clips.push({top: clipTop, bottom: Math.max(clipBottom, PAGE_H - clipTop - bHCH)});
              stdPageStartY = bRelTop;
            }
          }
        }

        if (isForceBreakAfter(bChild)) stdForceNext = true;
      }
      if (stdPageStartY < totalH) {
        offsets.push(stdPageStartY);
        clips.push({top: clipTop, bottom: clipBottom});
      }
      if (offsets.length === 0) {
        offsets.push(0);
        clips.push({top: clipTop, bottom: clipBottom});
      }
    }

    var numPages = offsets.length;

    for (var i = 0; i < numPages; i++) {
      var card = document.createElement('div');
      card.className = 'page-card';
      card.style.cssText = 'position:relative;width:' + PAGE_W + 'px;height:' + PAGE_H + 'px;overflow:hidden;background:#fff;'
        + (i > 0 ? 'page-break-before:always;break-before:page;' : '');

      var cl = clips[i];
      var hasClip = cl.top > 0 || cl.bottom > 0;

      if (hasClip) {
        // Content clip area — enforces top/bottom reserved regions
        var clipDiv = document.createElement('div');
        clipDiv.style.cssText = 'position:absolute;top:' + cl.top + 'px;left:0;right:0;bottom:' + cl.bottom + 'px;overflow:hidden;';
        var content = document.createElement('div');
        content.className = 'doc-content';
        content.style.marginTop = (-offsets[i]) + 'px';
        content.innerHTML = srcHtml;
        clipDiv.appendChild(content);
        card.appendChild(clipDiv);
      } else {
        var content = document.createElement('div');
        content.className = 'doc-content';
        content.style.marginTop = (-offsets[i]) + 'px';
        content.innerHTML = srcHtml;
        card.appendChild(content);
      }

      // Header/footer overlays (at page card level, outside clip area)
      var headerHtml = buildHfHtml(headerCfg, i + 1, numPages, 'header');
      if (headerHtml) {
        var hEl = document.createElement('div');
        hEl.innerHTML = headerHtml;
        card.appendChild(hEl.firstChild);
      }
      var footerHtml = buildHfHtml(footerCfg, i + 1, numPages, 'footer');
      if (footerHtml) {
        var fEl = document.createElement('div');
        fEl.innerHTML = footerHtml;
        card.appendChild(fEl.firstChild);
      }

      for (var j = 0; j < fields.length; j++) {
        var f = fields[j];
        if (f.page !== i + 1) continue;
        var ov = document.createElement('div');
        ov.style.cssText = 'position:absolute;left:' + f.left.toFixed(2) + 'px;top:'
          + f.top.toFixed(2) + 'px;width:' + f.width.toFixed(2) + 'px;height:'
          + f.height.toFixed(2) + 'px;display:flex;align-items:center;justify-content:center;overflow:hidden;z-index:10;';
        ov.innerHTML = f.html;
        card.appendChild(ov);
      }

      container.appendChild(card);
    }

    measure.style.display = 'none';
    var wrap = document.getElementById('__measureWrap');
    if (wrap) wrap.style.display = 'none';
    document.getElementById('__loading').style.display = 'none';

    /* Signal readiness: the opener window can now safely trigger print.
     * Also set a global flag so polling-based callers can detect completion.
     */
    window.__signdocReady = true;
    try {
      if (window.opener) {
        window.opener.postMessage({ type: 'signdoc:ready', pages: numPages }, '*');
      }
    } catch (e) { /* cross-origin or closed — ignored */ }
  }

  /*
   * CRITICAL: Wait for web fonts to finish loading before measuring content
   * height and paginating.  The signing page typically has fonts cached from
   * template editing, so its rAF measurement uses the correct font metrics.
   * The download HTML is a fresh page — fonts must be fetched first, otherwise
   * fallback-font metrics produce different line breaks, different content
   * height, and wrong page boundaries (last-page content missing).
   *
   * We use THREE rAF cycles (not two) to guarantee the browser has fully
   * committed the font-loaded layout before we read scrollHeight.
   */
  function afterPaint(fn, n) {
    if (n <= 0) { fn(); return; }
    requestAnimationFrame(function() { afterPaint(fn, n - 1); });
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function() {
      afterPaint(buildPages, 3);
    });
  } else {
    afterPaint(buildPages, 3);
  }
})();
</script>
</body>
</html>`;

    return html;
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async downloadFinal(
    tenantId: string,
    envelopeId: string,
  ): Promise<{ type: 'pdf'; data: Buffer } | { type: 'html'; html: string; subject: string }> {
    const envelope = await this.prisma.envelope.findFirst({
      where: { id: envelopeId, tenantId, deletedAt: null },
      include: {
        documents: { include: { sourceAsset: true, templateVersion: true } },
        recipients: { orderBy: { routingOrder: 'asc' } },
      },
    });

    if (!envelope) {
      throw new NotFoundException('Envelope not found');
    }

    if (envelope.status !== 'COMPLETED') {
      throw new BadRequestException('Envelope must be completed to download final document');
    }

    const document = envelope.documents[0];
    if (!document || !document.sourceAsset) {
      throw new NotFoundException('No document found for this envelope');
    }

    // Load field values for flattening
    const fieldValues = await this.prisma.fieldValue.findMany({
      where: { envelopeDocumentId: document.id },
    });

    // BUILDER mode: return signed HTML document (preserves original formatting)
    const isBuilderMode = document.sourceAsset.storagePath.startsWith('builder-placeholder/');
    if (isBuilderMode) {
      const builderHtml = document.templateVersion
        ? resolveBuilderHtml(document.templateVersion)
        : null;
      if (!builderHtml) {
        throw new NotFoundException('Builder HTML not found for this template');
      }

      // Load signature artifacts
      const artifactIds = fieldValues
        .map((fv) => fv.signatureArtifactId)
        .filter((id): id is string => id != null);
      const artifactMap = new Map<string, { imageData: string | null }>();
      if (artifactIds.length > 0) {
        const artifacts = await this.prisma.signatureArtifact.findMany({
          where: { id: { in: artifactIds } },
          select: { id: true, imageData: true },
        });
        artifacts.forEach((a) => artifactMap.set(a.id, a));
      }

      // DEBUG: log field values and artifacts used for overlay
      console.log(
        '[buildSignedHtml] fieldValues:',
        JSON.stringify(
          fieldValues.map((fv) => ({
            fieldType: fv.fieldType,
            page: fv.pageNumber,
            nX: fv.normalizedX,
            nY: fv.normalizedY,
            nW: fv.normalizedWidth,
            nH: fv.normalizedHeight,
            value: fv.value?.substring(0, 50),
            sigArtifactId: fv.signatureArtifactId,
          })),
          null,
          2,
        ),
      );
      console.log('[buildSignedHtml] artifactMap keys:', [...artifactMap.keys()]);
      for (const [k, v] of artifactMap.entries()) {
        try {
          const decrypted = decryptSignatureData(v.imageData!);
          console.log(
            `[buildSignedHtml] artifact ${k}: decrypted length=${decrypted.length}, starts with: ${decrypted.substring(0, 60)}`,
          );
        } catch (err) {
          console.log(`[buildSignedHtml] artifact ${k}: DECRYPT FAILED:`, err);
        }
      }
      console.log(
        '[buildSignedHtml] builderHtml length:',
        builderHtml.length,
        ', has <body>:',
        /<body/i.test(builderHtml),
        ', has <style>:',
        /<style/i.test(builderHtml),
      );

      const layoutConfig = (document.templateVersion as any)?.layoutConfig as Record<
        string,
        any
      > | null;
      const contentMargins = layoutConfig?.margins as
        | { top: number; right: number; bottom: number; left: number }
        | undefined;
      const html = await this.buildSignedHtml(
        builderHtml,
        fieldValues,
        artifactMap,
        contentMargins,
        {
          header: document.templateVersion?.headerConfig as Record<string, unknown> | null,
          footer: document.templateVersion?.footerConfig as Record<string, unknown> | null,
        },
      );
      return { type: 'html' as const, html, subject: envelope.subject || 'document' };
    }

    // PDF_OVERLAY mode: read the source PDF
    const pdfBytes = await this.storageService.getFile(document.sourceAsset.storagePath);

    // If no fields to flatten, return as-is
    if (fieldValues.length === 0) {
      return { type: 'pdf' as const, data: Buffer.from(pdfBytes) };
    }

    // Load signature artifacts for signature fields
    const artifactIds = fieldValues
      .map((fv) => fv.signatureArtifactId)
      .filter((id): id is string => id != null);

    const artifactMap = new Map<string, { imageData: string | null }>();
    if (artifactIds.length > 0) {
      const artifacts = await this.prisma.signatureArtifact.findMany({
        where: { id: { in: artifactIds } },
        select: { id: true, imageData: true },
      });
      artifacts.forEach((a) => artifactMap.set(a.id, a));
    }

    // Flatten with pdf-lib
    try {
      const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      for (const fv of fieldValues) {
        const page = pdfDoc.getPage((fv.pageNumber || 1) - 1);
        if (!page) continue;

        const { width: pageWidth, height: pageHeight } = page.getSize();
        const x = fv.normalizedX * pageWidth;
        const w = fv.normalizedWidth * pageWidth;
        const h = fv.normalizedHeight * pageHeight;
        const y = pageHeight - fv.normalizedY * pageHeight - h;

        const isSignatureField = fv.fieldType === 'SIGNATURE' || fv.fieldType === 'INITIALS';
        const artifact = fv.signatureArtifactId ? artifactMap.get(fv.signatureArtifactId) : null;

        if (isSignatureField && artifact?.imageData && w > 0 && h > 0) {
          try {
            const imageDataUrl = decryptSignatureData(artifact.imageData);
            const base64Data = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
            const imageBytes = Buffer.from(base64Data, 'base64');
            const embeddedImage = imageDataUrl.includes('image/png')
              ? await pdfDoc.embedPng(imageBytes)
              : await pdfDoc.embedJpg(imageBytes);
            page.drawImage(embeddedImage, { x, y, width: w, height: h });
          } catch {
            if (fv.value) {
              page.drawText(fv.value, { x, y, size: 8, font, color: rgb(0, 0, 0) });
            }
          }
        } else if (!isSignatureField && fv.value) {
          page.drawText(fv.value, {
            x,
            y,
            size: 10,
            font,
            color: rgb(0, 0, 0),
          });
        }
      }

      // Draw header/footer on every page if configured
      const hfConfig = {
        header: document.templateVersion?.headerConfig as Record<string, unknown> | null,
        footer: document.templateVersion?.footerConfig as Record<string, unknown> | null,
      };
      const SIDE_MARGIN = 36;
      const HEADER_TOP_PAD = 12;
      const FOOTER_BOT_PAD = 12;

      for (let pi = 0; pi < pdfDoc.getPageCount(); pi++) {
        const pg = pdfDoc.getPage(pi);
        const { width: pgW, height: pgH } = pg.getSize();
        const pageNum = pi + 1;
        const pageCount = pdfDoc.getPageCount();

        // Helper to draw a text block at a given Y position
        const drawBlockText = (
          text: string,
          yPos: number,
          block: { align?: string; fontSize?: number; bold?: boolean; italic?: boolean },
        ) => {
          if (!text) return;
          const fs = block.fontSize ?? 9;
          const textW = font.widthOfTextAtSize(text, fs);
          let tx = SIDE_MARGIN;
          if (block.align === 'center') tx = (pgW - textW) / 2;
          else if (block.align === 'right') tx = pgW - SIDE_MARGIN - textW;
          pg.drawText(text, { x: tx, y: yPos, size: fs, font, color: rgb(0.15, 0.13, 0.25) });
        };

        // Resolve block value
        const resolveValue = (block: Record<string, unknown>): string => {
          const type = block.type as string;
          const val = (block.value as string) || '';
          switch (type) {
            case 'page-number':
              if (val === 'page-only') return `Page ${pageNum}`;
              if (val === 'dash') return `— ${pageNum} —`;
              return `Page ${pageNum} of ${pageCount}`;
            case 'date':
              return val || new Date().toLocaleDateString();
            case 'company-name':
              return val || '';
            case 'legal-note':
              return val || '';
            default:
              return val;
          }
        };

        // Draw header blocks
        if (hfConfig.header && (hfConfig.header as Record<string, unknown>).enabled) {
          const hBlocks = (hfConfig.header as Record<string, unknown>).blocks as
            | Record<string, unknown>[]
            | undefined;
          const hText = (hfConfig.header as Record<string, unknown>).text as string | undefined;
          let yOff = pgH - HEADER_TOP_PAD;
          if (hBlocks && hBlocks.length > 0) {
            for (const blk of hBlocks) {
              const t = blk.type as string;
              if (t === 'divider') {
                yOff -= 4;
                pg.drawLine({
                  start: { x: SIDE_MARGIN, y: yOff },
                  end: { x: pgW - SIDE_MARGIN, y: yOff },
                  color: rgb(0.4, 0.4, 0.5),
                  thickness: 0.5,
                });
                yOff -= 4;
              } else if (t === 'spacer') {
                yOff -= 8;
              } else if (t === 'logo') {
                yOff -= (blk.imageHeight as number) ?? 28;
              } else {
                const text = resolveValue(blk);
                if (text) {
                  const fs = (blk.fontSize as number) ?? 9;
                  drawBlockText(text, yOff - fs, blk as { align?: string; fontSize?: number });
                  yOff -= fs + 3;
                }
              }
            }
          } else if (hText) {
            drawBlockText(hText, yOff - 9, { align: 'center', fontSize: 9 });
          }
        }

        // Draw footer blocks
        if (hfConfig.footer && (hfConfig.footer as Record<string, unknown>).enabled) {
          const fBlocks = (hfConfig.footer as Record<string, unknown>).blocks as
            | Record<string, unknown>[]
            | undefined;
          const fText = (hfConfig.footer as Record<string, unknown>).text as string | undefined;
          let yOff = FOOTER_BOT_PAD;
          if (fBlocks && fBlocks.length > 0) {
            // Render bottom-up: last block at bottom
            const reversed = [...fBlocks].reverse();
            for (const blk of reversed) {
              const t = blk.type as string;
              if (t === 'divider') {
                yOff += 4;
                pg.drawLine({
                  start: { x: SIDE_MARGIN, y: yOff },
                  end: { x: pgW - SIDE_MARGIN, y: yOff },
                  color: rgb(0.4, 0.4, 0.5),
                  thickness: 0.5,
                });
                yOff += 4;
              } else if (t === 'spacer') {
                yOff += 8;
              } else if (t === 'logo') {
                yOff += (blk.imageHeight as number) ?? 28;
              } else {
                const text = resolveValue(blk);
                if (text) {
                  const fs = (blk.fontSize as number) ?? 9;
                  drawBlockText(text, yOff, blk as { align?: string; fontSize?: number });
                  yOff += fs + 3;
                }
              }
            }
          } else if (fText) {
            drawBlockText(fText, yOff, { align: 'center', fontSize: 9 });
          }
        }
      }

      // Flatten form fields if present
      const form = pdfDoc.getForm();
      try {
        form.flatten();
      } catch {
        // Form may not exist, ignore
      }

      const flattenedBytes = await pdfDoc.save();

      await this.prisma.auditEvent.create({
        data: {
          tenantId,
          action: AuditAction.DOCUMENT_FINALIZED,
          resourceType: 'envelope',
          resourceId: envelopeId,
        },
      });

      return { type: 'pdf' as const, data: Buffer.from(flattenedBytes) };
    } catch {
      // If pdf-lib fails, return original PDF
      return { type: 'pdf' as const, data: Buffer.from(pdfBytes) };
    }
  }

  async downloadForRecipient(
    tenantId: string,
    envelopeId: string,
    recipientId: string,
  ): Promise<
    | { type: 'pdf'; buffer: Buffer; recipientName: string }
    | { type: 'html'; html: string; recipientName: string }
  > {
    const envelope = await this.prisma.envelope.findFirst({
      where: { id: envelopeId, tenantId, deletedAt: null },
      include: {
        documents: { include: { sourceAsset: true, templateVersion: true } },
        recipients: { orderBy: { routingOrder: 'asc' } },
      },
    });

    if (!envelope) {
      throw new NotFoundException('Envelope not found');
    }

    if (envelope.status !== 'COMPLETED') {
      throw new BadRequestException('Envelope must be completed to download');
    }

    const recipient = envelope.recipients.find((r) => r.id === recipientId);
    if (!recipient) {
      throw new NotFoundException('Recipient not found in this envelope');
    }

    const document = envelope.documents[0];
    if (!document || !document.sourceAsset) {
      throw new NotFoundException('No document found for this envelope');
    }

    // Load only this recipient's field values
    const fieldValues = await this.prisma.fieldValue.findMany({
      where: { envelopeDocumentId: document.id, recipientId },
    });

    // BUILDER mode: return signed HTML document
    const isBuilderMode = document.sourceAsset.storagePath.startsWith('builder-placeholder/');
    if (isBuilderMode) {
      const builderHtml = document.templateVersion
        ? resolveBuilderHtml(document.templateVersion)
        : null;
      if (!builderHtml) {
        throw new NotFoundException('Builder HTML not found for this template');
      }

      const artifactIds = fieldValues
        .map((fv) => fv.signatureArtifactId)
        .filter((id): id is string => id != null);
      const artifactMap = new Map<string, { imageData: string | null }>();
      if (artifactIds.length > 0) {
        const artifacts = await this.prisma.signatureArtifact.findMany({
          where: { id: { in: artifactIds } },
          select: { id: true, imageData: true },
        });
        artifacts.forEach((a) => artifactMap.set(a.id, a));
      }

      const layoutConfig = (document.templateVersion as any)?.layoutConfig as Record<
        string,
        any
      > | null;
      const contentMargins = layoutConfig?.margins as
        | { top: number; right: number; bottom: number; left: number }
        | undefined;
      const html = await this.buildSignedHtml(
        builderHtml,
        fieldValues,
        artifactMap,
        contentMargins,
        {
          header: document.templateVersion?.headerConfig as Record<string, unknown> | null,
          footer: document.templateVersion?.footerConfig as Record<string, unknown> | null,
        },
      );
      return { type: 'html' as const, html, recipientName: recipient.name };
    }

    // PDF_OVERLAY mode
    const pdfBytes = await this.storageService.getFile(document.sourceAsset.storagePath);

    if (fieldValues.length === 0) {
      return { type: 'pdf' as const, buffer: Buffer.from(pdfBytes), recipientName: recipient.name };
    }

    const artifactIds = fieldValues
      .map((fv) => fv.signatureArtifactId)
      .filter((id): id is string => id != null);

    const artifactMap = new Map<string, { imageData: string | null }>();
    if (artifactIds.length > 0) {
      const artifacts = await this.prisma.signatureArtifact.findMany({
        where: { id: { in: artifactIds } },
        select: { id: true, imageData: true },
      });
      artifacts.forEach((a) => artifactMap.set(a.id, a));
    }

    try {
      const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      for (const fv of fieldValues) {
        const page = pdfDoc.getPage((fv.pageNumber || 1) - 1);
        if (!page) continue;

        const { width: pageWidth, height: pageHeight } = page.getSize();
        const x = fv.normalizedX * pageWidth;
        const w = fv.normalizedWidth * pageWidth;
        const h = fv.normalizedHeight * pageHeight;
        const y = pageHeight - fv.normalizedY * pageHeight - h;

        const isSignatureField = fv.fieldType === 'SIGNATURE' || fv.fieldType === 'INITIALS';
        const artifact = fv.signatureArtifactId ? artifactMap.get(fv.signatureArtifactId) : null;

        if (isSignatureField && artifact?.imageData && w > 0 && h > 0) {
          try {
            const imageDataUrl = decryptSignatureData(artifact.imageData);
            const base64Data = imageDataUrl.replace(/^data:image\/\w+;base64,/, '');
            const imageBytes = Buffer.from(base64Data, 'base64');
            const embeddedImage = imageDataUrl.includes('image/png')
              ? await pdfDoc.embedPng(imageBytes)
              : await pdfDoc.embedJpg(imageBytes);
            page.drawImage(embeddedImage, { x, y, width: w, height: h });
          } catch {
            if (fv.value) {
              page.drawText(fv.value, { x, y, size: 8, font, color: rgb(0, 0, 0) });
            }
          }
        } else if (!isSignatureField && fv.value) {
          page.drawText(fv.value, { x, y, size: 10, font, color: rgb(0, 0, 0) });
        }
      }

      const form = pdfDoc.getForm();
      try {
        form.flatten();
      } catch {
        /* no form */
      }

      const flattenedBytes = await pdfDoc.save();
      return {
        type: 'pdf' as const,
        buffer: Buffer.from(flattenedBytes),
        recipientName: recipient.name,
      };
    } catch {
      return { type: 'pdf' as const, buffer: Buffer.from(pdfBytes), recipientName: recipient.name };
    }
  }

  async generateCertificate(tenantId: string, envelopeId: string): Promise<Buffer> {
    const envelope = await this.prisma.envelope.findFirst({
      where: { id: envelopeId, tenantId, deletedAt: null },
      include: {
        recipients: { orderBy: { routingOrder: 'asc' } },
        documents: { include: { sourceAsset: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        template: { select: { id: true, name: true } },
      },
    });

    if (!envelope) {
      throw new NotFoundException('Envelope not found');
    }

    if (envelope.status !== 'COMPLETED') {
      throw new BadRequestException('Envelope must be completed to generate certificate');
    }

    // Gather signing sessions for evidence
    const sessions = await this.prisma.signingSession.findMany({
      where: { recipient: { envelopeId } },
      include: { recipient: true },
      orderBy: { startedAt: 'asc' },
    });

    // Gather audit trail
    const auditEvents = await this.prisma.auditEvent.findMany({
      where: { resourceType: 'envelope', resourceId: envelopeId },
      orderBy: { createdAt: 'asc' },
    });

    // Build certificate PDF
    const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const page = pdfDoc.addPage([595, 842]); // A4 size
    let yPos = 740;
    const leftMargin = 50;

    // Header
    page.drawText('CERTIFICATE OF COMPLETION', {
      x: leftMargin,
      y: yPos,
      size: 18,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.3),
    });
    yPos -= 30;

    page.drawText(`Envelope: ${envelope.subject}`, {
      x: leftMargin,
      y: yPos,
      size: 11,
      font,
    });
    yPos -= 18;
    page.drawText(`Envelope ID: ${envelope.id}`, {
      x: leftMargin,
      y: yPos,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.4),
    });
    yPos -= 18;
    page.drawText(`Created: ${envelope.createdAt.toISOString()}`, {
      x: leftMargin,
      y: yPos,
      size: 9,
      font,
    });
    yPos -= 16;
    page.drawText(`Completed: ${envelope.completedAt?.toISOString() || 'N/A'}`, {
      x: leftMargin,
      y: yPos,
      size: 9,
      font,
    });
    yPos -= 30;

    // Signer Evidence
    page.drawText('SIGNER EVIDENCE', {
      x: leftMargin,
      y: yPos,
      size: 13,
      font: boldFont,
    });
    yPos -= 20;

    for (const recipient of envelope.recipients) {
      const session = sessions.find((s) => s.recipientId === recipient.id);
      page.drawText(`${recipient.name} (${recipient.email})`, {
        x: leftMargin,
        y: yPos,
        size: 10,
        font: boldFont,
      });
      yPos -= 15;
      page.drawText(
        `  Role: ${recipient.recipientRole || recipient.recipientType}  |  Status: ${recipient.status}`,
        {
          x: leftMargin,
          y: yPos,
          size: 9,
          font,
        },
      );
      yPos -= 14;
      if (recipient.completedAt) {
        page.drawText(`  Completed: ${recipient.completedAt.toISOString()}`, {
          x: leftMargin,
          y: yPos,
          size: 9,
          font,
        });
        yPos -= 14;
      }
      if (session) {
        page.drawText(
          `  IP: ${session.ipAddress || 'N/A'}  |  Agent: ${(session.userAgent || 'N/A').substring(0, 60)}`,
          {
            x: leftMargin,
            y: yPos,
            size: 8,
            font,
            color: rgb(0.4, 0.4, 0.4),
          },
        );
        yPos -= 14;
      }
      yPos -= 6;

      if (yPos < 80) {
        const newPage = pdfDoc.addPage([595, 842]);
        yPos = 740;
      }
    }

    // Audit Trail Summary
    yPos -= 10;
    page.drawText('AUDIT TRAIL', {
      x: leftMargin,
      y: yPos,
      size: 13,
      font: boldFont,
    });
    yPos -= 20;

    for (const event of auditEvents.slice(0, 20)) {
      if (yPos < 80) break;
      page.drawText(`${event.createdAt.toISOString()} — ${event.action}`, {
        x: leftMargin,
        y: yPos,
        size: 8,
        font,
      });
      yPos -= 12;
    }

    // Footer - document seal reference
    const sealEvent = auditEvents.find((e) => e.action === 'ENVELOPE_COMPLETED' && e.metadata);
    if (sealEvent) {
      yPos -= 20;
      page.drawText('Document Integrity: HMAC-SHA512+AES-256-GCM seal applied', {
        x: leftMargin,
        y: yPos,
        size: 8,
        font,
        color: rgb(0.2, 0.5, 0.2),
      });
    }

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.CERTIFICATE_GENERATED,
        resourceType: 'envelope',
        resourceId: envelopeId,
      },
    });

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }
}
