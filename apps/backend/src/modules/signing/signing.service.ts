import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { SubmitFieldValuesDto } from './dto/submit-field-values.dto';
import { AuditAction } from '@signdoc/shared';
import * as crypto from 'crypto';
import { buildHostedSigningPath } from './signing-redirect.util';
import { SigningTokenService } from './signing-token.service';

// AES-256-GCM encryption for signatures and documents
const ENCRYPTION_ALGO = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

function getEncryptionKey(): Buffer {
  const secret =
    process.env.SIGNATURE_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'default-dev-key-change-in-production';
  return crypto.createHash('sha256').update(secret).digest();
}

function encryptData(data: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGO, key, iv);
  let encrypted = cipher.update(data, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const authTag = cipher.getAuthTag();
  // Format: iv:authTag:ciphertext (all base64)
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`;
}

function decryptData(encryptedStr: string): string {
  const key = getEncryptionKey();
  const [ivB64, tagB64, ciphertext] = encryptedStr.split(':');
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGO, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(ciphertext, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

@Injectable()
export class SigningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly signingTokenService: SigningTokenService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async resolveRedirect(token: string) {
    const recipient = await this.prisma.envelopeRecipient.findFirst({
      where: { redirectToken: token },
      include: {
        envelope: {
          include: {
            tenant: {
              select: {
                id: true,
                name: true,
                publicAppBaseUrl: true,
                signingRedirectBaseUrl: true,
                allowedSigningRedirectOrigin: true,
                defaultSigningPathTemplate: true,
              },
            },
          },
        },
      },
    });

    if (!recipient) {
      throw new UnauthorizedException('Invalid or expired signing redirect token');
    }

    if (recipient.redirectTokenExpiresAt && recipient.redirectTokenExpiresAt < new Date()) {
      throw new UnauthorizedException('Signing redirect token has expired');
    }

    if (!recipient.accessToken) {
      throw new UnauthorizedException('Hosted signing token is not available');
    }

    const exchangeToken = await this.signingTokenService.issueExchangeToken(
      recipient.id,
      recipient.accessToken,
    );
    const appWebUrl = this.config
      .get<string>('APP_WEB_URL', 'http://localhost:5173')
      .replace(/\/$/, '');
    const cleanSigningUrl = `${appWebUrl}${buildHostedSigningPath(exchangeToken, '/sign/session')}`;

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: AuditAction.ENVELOPE_VIEWED,
        resourceType: 'signing-redirect',
        resourceId: recipient.id,
        metadata: {
          redirectTokenPrefix: token.slice(0, 12),
          cleanSigningUrl,
        },
      },
    });

    return {
      redirectToken: token,
      cleanSigningUrl,
      hostedSigningUrl: cleanSigningUrl,
      envelope: {
        id: recipient.envelope.id,
        subject: recipient.envelope.subject,
        status: recipient.envelope.status,
      },
      recipient: {
        id: recipient.id,
        email: recipient.email,
        name: recipient.name,
        recipientRole: recipient.recipientRole,
        recipientType: recipient.recipientType,
        status: recipient.status,
      },
      tenant: recipient.envelope.tenant,
    };
  }

  async validateSignerToken(token: string) {
    const recipient = await this.signingTokenService.resolveRecipientFromPublicToken(token, {
      include: {
        envelope: {
          include: {
            documents: {
              include: { sourceAsset: true, templateVersion: { include: { fields: true } } },
            },
            template: {
              include: {
                versions: {
                  where: { isPublished: true },
                  orderBy: { version: 'desc' as const },
                  take: 1,
                  include: { fields: true },
                },
              },
            },
          },
        },
      },
    });

    return this.signingTokenService.validateRecipientState(recipient);
  }

  async getSigningSession(token: string) {
    const recipient = await this.validateSignerToken(token);

    // Mark as viewed if first time
    if (!recipient.viewedAt) {
      await this.prisma.envelopeRecipient.update({
        where: { id: recipient.id },
        data: { viewedAt: new Date() },
      });
    }

    // Look up any pre-filled variable field values (created during send)
    const prefilledValues = await this.prisma.fieldValue.findMany({
      where: {
        recipientId: recipient.id,
        fieldType: 'VARIABLE',
      },
    });
    const prefilledByFieldId = new Map(prefilledValues.map((v) => [v.templateFieldId, v.value]));

    return {
      recipient: {
        id: recipient.id,
        name: recipient.name,
        email: recipient.email,
        recipientRole: recipient.recipientRole,
        status: recipient.status,
      },
      envelope: {
        id: recipient.envelope.id,
        subject: recipient.envelope.subject,
        message: recipient.envelope.message,
        status: recipient.envelope.status,
      },
      documents:
        recipient.envelope.documents.length > 0
          ? recipient.envelope.documents.map((doc) => {
              // Detect BUILDER docs that have been converted to real PDF
              // (storagePath no longer starts with 'builder-placeholder/')
              const isConvertedToPdf =
                doc.sourceAsset &&
                doc.templateVersion?.renderingMode === 'BUILDER' &&
                !doc.sourceAsset.storagePath.startsWith('builder-placeholder/');

              return {
                id: doc.id,
                sourceAsset: doc.sourceAsset,
                // Serve converted BUILDER docs as PDF_OVERLAY so the signing
                // page renders them on canvas via pdf.js
                renderingMode: isConvertedToPdf
                  ? 'PDF_OVERLAY'
                  : (doc.templateVersion?.renderingMode ?? null),
                builderHtml: isConvertedToPdf ? null : (doc.templateVersion?.builderHtml ?? null),
                headerConfig: doc.templateVersion?.headerConfig ?? null,
                footerConfig: doc.templateVersion?.footerConfig ?? null,
                layoutConfig: doc.templateVersion?.layoutConfig ?? null,
                fields:
                  doc.templateVersion?.fields
                    ?.filter((f) => f.recipientRole === recipient.recipientRole)
                    .map((f) => ({
                      ...f,
                      readOnly: f.fieldType === 'VARIABLE',
                      ...(f.fieldType === 'VARIABLE' && prefilledByFieldId.has(f.id)
                        ? { defaultValue: prefilledByFieldId.get(f.id) }
                        : {}),
                    })) || [],
              };
            })
          : this.buildBuilderDocuments(recipient, prefilledByFieldId),
    };
  }

  /**
   * Fallback for BUILDER-mode templates that have no PDF-based EnvelopeDocument.
   * Returns a virtual document entry with builderHtml so the signing page can render it.
   */
  private buildBuilderDocuments(
    recipient: any,
    prefilledByFieldId: Map<string | null, string | null>,
  ) {
    const tv = (recipient.envelope as any).template?.versions?.[0];
    if (!tv?.builderHtml) return [];

    return [
      {
        id: `builder-${tv.id}`,
        sourceAsset: null,
        renderingMode: tv.renderingMode ?? 'BUILDER',
        builderHtml: tv.builderHtml,
        headerConfig: tv.headerConfig ?? null,
        footerConfig: tv.footerConfig ?? null,
        layoutConfig: tv.layoutConfig ?? null,
        fields:
          tv.fields
            ?.filter((f: any) => f.recipientRole === recipient.recipientRole)
            .map((f: any) => ({
              ...f,
              readOnly: f.fieldType === 'VARIABLE',
              ...(f.fieldType === 'VARIABLE' && prefilledByFieldId.has(f.id)
                ? { defaultValue: prefilledByFieldId.get(f.id) }
                : {}),
            })) || [],
      },
    ];
  }

  async startSession(token: string, ipAddress?: string, userAgent?: string) {
    const recipient = await this.validateSignerToken(token);

    const session = await this.prisma.signingSession.create({
      data: {
        recipientId: recipient.id,
        ipAddress,
        userAgent,
      },
    });

    // Update envelope to IN_PROGRESS if DELIVERED or SENT
    if (['SENT', 'DELIVERED'].includes(recipient.envelope.status)) {
      await this.prisma.envelope.update({
        where: { id: recipient.envelopeId },
        data: { status: 'IN_PROGRESS' },
      });
    }

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: AuditAction.SIGNING_SESSION_CREATED,
        resourceType: 'signing_session',
        resourceId: session.id,
      },
    });

    return session;
  }

  async submitFieldValues(token: string, sessionId: string, dto: SubmitFieldValuesDto) {
    const recipient = await this.validateSignerToken(token);

    const session = await this.prisma.signingSession.findFirst({
      where: { id: sessionId, recipientId: recipient.id },
    });

    if (!session) {
      throw new NotFoundException('Signing session not found');
    }

    let documentId = recipient.envelope.documents[0]?.id as string | undefined;

    // BUILDER mode: if no EnvelopeDocument exists (legacy envelopes created before fix),
    // create a placeholder DocumentAsset + EnvelopeDocument on-the-fly
    if (!documentId) {
      const tv = (recipient.envelope as any).template?.versions?.[0];
      if (tv?.renderingMode === 'BUILDER' && tv.builderHtml) {
        const htmlContent = tv.builderHtml as string;
        const placeholderAsset = await this.prisma.documentAsset.create({
          data: {
            tenantId: recipient.envelope.tenantId,
            originalFileName: `builder-${tv.id}.html`,
            storagePath: `builder-placeholder/${tv.id}`,
            mimeType: 'text/html',
            fileSize: Buffer.byteLength(htmlContent, 'utf8'),
            checksum: crypto.createHash('sha256').update(htmlContent).digest('hex'),
            uploadedById: recipient.envelope.createdById,
          },
        });
        const newDoc = await this.prisma.envelopeDocument.create({
          data: {
            envelopeId: recipient.envelopeId,
            templateVersionId: tv.id,
            sourceAssetId: placeholderAsset.id,
            orderIndex: 0,
          },
        });
        documentId = newDoc.id;
      } else {
        throw new BadRequestException('No document found for this envelope');
      }
    }

    for (const fieldValue of dto.values) {
      // Look up template field for position data and field type
      const templateField = fieldValue.fieldId
        ? await this.prisma.templateField.findUnique({ where: { id: fieldValue.fieldId } })
        : null;

      // Encrypt signature data if present
      let encryptedSignatureData: string | undefined;
      if (fieldValue.signatureData) {
        encryptedSignatureData = encryptData(fieldValue.signatureData);
      }

      const createdFieldValue = await this.prisma.fieldValue.create({
        data: {
          envelopeDocumentId: documentId,
          recipientId: recipient.id,
          templateFieldId: fieldValue.fieldId,
          fieldType: templateField?.fieldType || 'SIGNATURE',
          pageNumber: templateField?.pageNumber ?? 1,
          x: templateField?.x ?? 0,
          y: templateField?.y ?? 0,
          width: templateField?.width ?? 0,
          height: templateField?.height ?? 0,
          normalizedX: templateField?.normalizedX ?? 0,
          normalizedY: templateField?.normalizedY ?? 0,
          normalizedWidth: templateField?.normalizedWidth ?? 0,
          normalizedHeight: templateField?.normalizedHeight ?? 0,
          value: fieldValue.value,
        },
      });

      // Store encrypted signature artifact and link back to field value
      if (encryptedSignatureData) {
        const sigType = fieldValue.signatureType || 'DRAWN';
        const artifact = await this.prisma.signatureArtifact.create({
          data: {
            signingSessionId: sessionId,
            type: sigType,
            imageData: encryptedSignatureData,
            typedValue: fieldValue.typedValue || null,
            fontFamily: fieldValue.fontFamily || null,
          },
        });

        await this.prisma.fieldValue.update({
          where: { id: createdFieldValue.id },
          data: { signatureArtifactId: artifact.id },
        });
      }
    }

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: AuditAction.FIELD_VALUE_SUBMITTED,
        resourceType: 'signing_session',
        resourceId: sessionId,
      },
    });

    return { submitted: dto.values.length };
  }

  async completeSession(token: string, sessionId: string) {
    const recipient = await this.validateSignerToken(token);

    const session = await this.prisma.signingSession.findFirst({
      where: { id: sessionId, recipientId: recipient.id },
    });

    if (!session) {
      throw new NotFoundException('Signing session not found');
    }

    let allRecipientsCompleted = false;

    await this.prisma.$transaction(async (tx) => {
      await tx.signingSession.update({
        where: { id: sessionId },
        data: { completedAt: new Date() },
      });

      await tx.envelopeRecipient.update({
        where: { id: recipient.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      });

      // Check if all recipients have completed
      const pendingRecipients = await tx.envelopeRecipient.count({
        where: {
          envelopeId: recipient.envelopeId,
          status: { notIn: ['COMPLETED', 'DECLINED', 'VOIDED'] },
          recipientType: { not: 'CC' },
        },
      });

      if (pendingRecipients === 0) {
        await tx.envelope.update({
          where: { id: recipient.envelopeId },
          data: { status: 'COMPLETED', completedAt: new Date() },
        });
        allRecipientsCompleted = true;
      }
    });

    // Generate document seal AFTER transaction completes (non-blocking)
    if (allRecipientsCompleted) {
      try {
        await this.generateDocumentSeal(recipient.envelopeId);
      } catch (err) {
        // Log but don't fail the completion — seal is ancillary
        console.error('Failed to generate document seal:', err);
      }
    }

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: AuditAction.SIGNING_SESSION_COMPLETED,
        resourceType: 'signing_session',
        resourceId: sessionId,
      },
    });

    this.eventEmitter.emit('signing.completed', {
      tenantId: recipient.envelope.tenantId,
      event: 'recipient.completed',
      data: {
        envelopeId: recipient.envelopeId,
        recipientId: recipient.id,
        recipientEmail: recipient.email,
        allCompleted: allRecipientsCompleted,
      },
    });

    if (allRecipientsCompleted) {
      this.eventEmitter.emit('envelope.completed', {
        tenantId: recipient.envelope.tenantId,
        event: 'envelope.completed',
        data: { envelopeId: recipient.envelopeId },
      });
    }

    return { completed: true };
  }

  /**
   * Creates a cryptographic seal (HMAC + encrypted hash) of the completed document.
   * This ensures document integrity — any tampering with field values or signatures
   * after completion can be detected.
   */
  private async generateDocumentSeal(envelopeId: string) {
    // Gather all field values for this envelope
    const fieldValues = await this.prisma.fieldValue.findMany({
      where: { envelopeDocument: { envelopeId } },
      orderBy: [{ envelopeDocumentId: 'asc' }, { templateFieldId: 'asc' }],
    });

    // Gather all signature artifacts
    const signatures = await this.prisma.signatureArtifact.findMany({
      where: { session: { recipient: { envelopeId } } },
      orderBy: { createdAt: 'asc' },
    });

    // Build canonical representation for hashing
    const sealPayload = JSON.stringify({
      envelopeId,
      completedAt: new Date().toISOString(),
      fieldValues: fieldValues.map((fv) => ({
        id: fv.id,
        fieldType: fv.fieldType,
        value: fv.value,
        templateFieldId: fv.templateFieldId,
      })),
      signatureCount: signatures.length,
      signatureIds: signatures.map((s) => s.id),
    });

    // HMAC-SHA512 integrity hash
    const key = getEncryptionKey();
    const hmac = crypto.createHmac('sha512', key);
    hmac.update(sealPayload);
    const integrityHash = hmac.digest('hex');

    // Encrypt the full payload
    const encryptedPayload = encryptData(sealPayload);

    // Store as audit event with the seal data
    await this.prisma.auditEvent.create({
      data: {
        tenantId: (await this.prisma.envelope.findUnique({ where: { id: envelopeId } }))!.tenantId,
        action: AuditAction.ENVELOPE_COMPLETED,
        resourceType: 'envelope',
        resourceId: envelopeId,
        metadata: {
          documentSeal: {
            algorithm: 'HMAC-SHA512+AES-256-GCM',
            integrityHash,
            encryptedPayload,
            sealedAt: new Date().toISOString(),
          },
        },
      },
    });
  }

  // ===== APPROVAL ROUTING =====

  /**
   * Submit an approval decision for an APPROVER-type recipient.
   * Approvers must approve before signers at the same or later routingOrder can proceed.
   */
  async submitApproval(token: string, decision: 'APPROVED' | 'REJECTED', comment?: string) {
    const recipient = await this.validateSignerToken(token);

    if (recipient.recipientType !== 'APPROVER') {
      throw new BadRequestException('Only approvers can submit approval decisions');
    }

    if (recipient.approvalStatus && recipient.approvalStatus !== 'PENDING') {
      throw new BadRequestException('Approval decision already submitted');
    }

    // Check routing order: ensure all prior approvers have approved
    const priorApprovers = await this.prisma.envelopeRecipient.findMany({
      where: {
        envelopeId: recipient.envelopeId,
        recipientType: 'APPROVER',
        routingOrder: { lt: recipient.routingOrder },
      },
    });

    const pendingPrior = priorApprovers.filter(
      (a) => !a.approvalStatus || a.approvalStatus === 'PENDING',
    );

    if (pendingPrior.length > 0) {
      throw new BadRequestException('Prior approvers must complete their review first');
    }

    const rejectedPrior = priorApprovers.filter((a) => a.approvalStatus === 'REJECTED');
    if (rejectedPrior.length > 0) {
      throw new BadRequestException('A prior approver has rejected this envelope');
    }

    await this.prisma.envelopeRecipient.update({
      where: { id: recipient.id },
      data: {
        approvalStatus: decision,
        approvalComment: comment,
        approvedAt: new Date(),
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });

    const auditAction =
      decision === 'APPROVED' ? AuditAction.APPROVAL_COMPLETED : AuditAction.APPROVAL_REJECTED;

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: auditAction,
        resourceType: 'envelope',
        resourceId: recipient.envelopeId,
        metadata: { recipientId: recipient.id, decision, comment },
      },
    });

    // If rejected, void the envelope
    if (decision === 'REJECTED') {
      await this.prisma.envelope.update({
        where: { id: recipient.envelopeId },
        data: {
          status: 'DECLINED',
          voidReason: `Rejected by approver: ${comment || 'No reason given'}`,
        },
      });
    }

    return { decision, recipientId: recipient.id };
  }

  /**
   * Decline signing as a signer.
   */
  async declineSigning(token: string, reason?: string) {
    const recipient = await this.validateSignerToken(token);

    await this.prisma.$transaction(async (tx) => {
      await tx.envelopeRecipient.update({
        where: { id: recipient.id },
        data: {
          status: 'DECLINED',
          completedAt: new Date(),
        },
      });

      await tx.envelope.update({
        where: { id: recipient.envelopeId },
        data: {
          status: 'DECLINED',
          voidReason: reason || `Declined by ${recipient.name}`,
        },
      });
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: AuditAction.SIGNING_SESSION_COMPLETED,
        resourceType: 'envelope',
        resourceId: recipient.envelopeId,
        metadata: { recipientId: recipient.id, declined: true, reason },
      },
    });

    return { declined: true, recipientId: recipient.id };
  }

  /**
   * Returns the signature configuration for the signing modal.
   * Validates the signer token first to ensure only authorized signers can fetch this.
   */
  async getSignatureConfig(token: string) {
    // Validate token — will throw UnauthorizedException if invalid
    const recipient = await this.validateSignerToken(token);

    // Load tenant branding for optional customization
    const branding = await this.prisma.tenantBranding.findUnique({
      where: { tenantId: recipient.envelope.tenantId },
    });

    return {
      signerName: recipient.name,
      signerEmail: recipient.email,
      fieldTypes: ['SIGNATURE', 'INITIALS'],
      methods: {
        typed: {
          enabled: true,
          fonts: [
            { name: 'Great Vibes', family: "'Great Vibes', cursive", url: 'Great+Vibes' },
            { name: 'Alex Brush', family: "'Alex Brush', cursive", url: 'Alex+Brush' },
            { name: 'Italianno', family: "'Italianno', cursive", url: 'Italianno' },
            { name: 'Dancing Script', family: "'Dancing Script', cursive", url: 'Dancing+Script' },
            { name: 'Pinyon Script', family: "'Pinyon Script', cursive", url: 'Pinyon+Script' },
            { name: 'Parisienne', family: "'Parisienne', cursive", url: 'Parisienne' },
            { name: 'Tangerine', family: "'Tangerine', cursive", url: 'Tangerine' },
            { name: 'Allura', family: "'Allura', cursive", url: 'Allura' },
            { name: 'Satisfy', family: "'Satisfy', cursive", url: 'Satisfy' },
            { name: 'Bad Script', family: "'Bad Script', cursive", url: 'Bad+Script' },
            { name: 'Cookie', family: "'Cookie', cursive", url: 'Cookie' },
            {
              name: 'Petit Formal Script',
              family: "'Petit Formal Script', cursive",
              url: 'Petit+Formal+Script',
            },
            { name: 'Ruthie', family: "'Ruthie', cursive", url: 'Ruthie' },
            {
              name: 'Mrs Saint Delafield',
              family: "'Mrs Saint Delafield', cursive",
              url: 'Mrs+Saint+Delafield',
            },
            {
              name: 'Herr Von Muellerhoff',
              family: "'Herr Von Muellerhoff', cursive",
              url: 'Herr+Von+Muellerhoff',
            },
            { name: 'Yellowtail', family: "'Yellowtail', cursive", url: 'Yellowtail' },
            { name: 'Meie Script', family: "'Meie Script', cursive", url: 'Meie+Script' },
            { name: 'Clicker Script', family: "'Clicker Script', cursive", url: 'Clicker+Script' },
            {
              name: 'Euphoria Script',
              family: "'Euphoria Script', cursive",
              url: 'Euphoria+Script',
            },
          ],
        },
        drawn: { enabled: true },
        upload: {
          enabled: true,
          maxSizeKB: 200,
          acceptedTypes: ['image/png', 'image/jpeg', 'image/webp'],
        },
      },
      branding: branding
        ? {
            primaryColor: branding.primaryColor,
            logoUrl: branding.logoUrl,
            companyName: branding.companyName,
          }
        : null,
    };
  }
}
