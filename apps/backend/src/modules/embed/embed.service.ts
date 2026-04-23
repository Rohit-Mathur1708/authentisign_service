import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEmbedSessionDto } from './dto/create-embed-session.dto';
import { AuditAction } from '@signdoc/shared';
import { normalizeOrigin } from '../signing/signing-redirect.util';

@Injectable()
export class EmbedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Creates a short-lived embedded signing session.
   * Called by authenticated tenant APIs (not the signer).
   */
  async createSession(tenantId: string, dto: CreateEmbedSessionDto) {
    const envelope = await this.prisma.envelope.findFirst({
      where: { id: dto.envelopeId, tenantId, deletedAt: null },
      include: {
        recipients: true,
        tenant: {
          select: {
            allowedSigningRedirectOrigin: true,
          },
        },
      },
    });

    if (!envelope) {
      throw new NotFoundException('Envelope not found');
    }

    if (!['SENT', 'DELIVERED', 'IN_PROGRESS'].includes(envelope.status)) {
      throw new BadRequestException(
        `Cannot create embed session for envelope in ${envelope.status} status`,
      );
    }

    const recipient = envelope.recipients.find((r) => r.id === dto.recipientId);
    if (!recipient) {
      throw new NotFoundException('Recipient not found in this envelope');
    }

    if (['COMPLETED', 'DECLINED', 'VOIDED'].includes(recipient.status)) {
      throw new BadRequestException(`Recipient has already ${recipient.status.toLowerCase()}`);
    }

    if (dto.returnUrl && envelope.tenant.allowedSigningRedirectOrigin) {
      const returnOrigin = normalizeOrigin(dto.returnUrl);
      if (returnOrigin !== envelope.tenant.allowedSigningRedirectOrigin) {
        throw new ForbiddenException('Embed returnUrl is not allowed for this tenant');
      }
    }

    // Generate a short-lived embed-specific token (15 minutes)
    const embedToken = `emb_${crypto.randomBytes(32).toString('hex')}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min

    // Store in recipient — we reuse the access token approach but with a new embed token
    // The embed token is separate from the email-based access token
    await this.prisma.envelopeRecipient.update({
      where: { id: recipient.id },
      data: {
        accessToken: embedToken,
        tokenExpiresAt: expiresAt,
      },
    });

    // Audit
    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.SIGNING_SESSION_CREATED,
        resourceType: 'embed_session',
        resourceId: recipient.id,
        metadata: {
          envelopeId: dto.envelopeId,
          recipientId: dto.recipientId,
          embedToken: embedToken.slice(0, 12) + '...',
        },
      },
    });

    const appWebUrl = this.config.get<string>('APP_WEB_URL', 'http://localhost:5173');

    return {
      token: embedToken,
      expiresAt: expiresAt.toISOString(),
      url: `${appWebUrl}/embed/sign/${embedToken}`,
      envelopeId: envelope.id,
      recipientId: recipient.id,
      recipientName: recipient.name,
      recipientEmail: recipient.email,
      returnUrl: dto.returnUrl,
    };
  }

  /**
   * Validates an embed token and returns session data.
   * Called from the public embed route (no auth required).
   */
  async getSession(token: string) {
    if (!token.startsWith('emb_')) {
      throw new UnauthorizedException('Invalid embed token format');
    }

    const recipient = await this.prisma.envelopeRecipient.findUnique({
      where: { accessToken: token },
      include: {
        envelope: {
          include: {
            documents: {
              include: {
                sourceAsset: true,
                templateVersion: { include: { fields: true } },
              },
            },
          },
        },
      },
    });

    if (!recipient) {
      throw new UnauthorizedException('Invalid or expired embed session');
    }

    if (recipient.tokenExpiresAt && recipient.tokenExpiresAt < new Date()) {
      throw new UnauthorizedException('Embed session has expired');
    }

    const envelope = recipient.envelope;

    if (envelope.status === 'VOIDED') {
      return { status: 'voided', message: 'This envelope has been voided' };
    }

    if (recipient.status === 'COMPLETED') {
      return { status: 'completed', message: 'Signing already completed' };
    }

    if (recipient.status === 'DECLINED') {
      return { status: 'declined', message: 'Signing was declined' };
    }

    // Mark as viewed
    if (!recipient.viewedAt) {
      await this.prisma.envelopeRecipient.update({
        where: { id: recipient.id },
        data: { viewedAt: new Date() },
      });
    }

    return {
      status: 'ready',
      recipient: {
        id: recipient.id,
        name: recipient.name,
        email: recipient.email,
        recipientRole: recipient.recipientRole,
      },
      envelope: {
        id: envelope.id,
        subject: envelope.subject,
        message: envelope.message,
        status: envelope.status,
      },
      documents: envelope.documents.map((doc) => ({
        id: doc.id,
        sourceAsset: doc.sourceAsset
          ? {
              id: doc.sourceAsset.id,
              storagePath: doc.sourceAsset.storagePath,
              originalFileName: doc.sourceAsset.originalFileName,
              pageCount: doc.sourceAsset.pageCount,
            }
          : null,
        headerConfig: doc.templateVersion?.headerConfig ?? null,
        footerConfig: doc.templateVersion?.footerConfig ?? null,
        fields:
          doc.templateVersion?.fields?.filter((f) => f.recipientRole === recipient.recipientRole) ||
          [],
      })),
    };
  }

  /**
   * Report an event from the embed context (analytics/audit).
   */
  async reportEvent(token: string, event: string, metadata?: Record<string, unknown>) {
    const recipient = await this.prisma.envelopeRecipient.findUnique({
      where: { accessToken: token },
      include: { envelope: true },
    });

    if (!recipient) {
      throw new UnauthorizedException('Invalid embed token');
    }

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: AuditAction.ENVELOPE_VIEWED,
        resourceType: 'embed_session',
        resourceId: recipient.id,
        metadata: { event, ...(metadata || {}) },
      },
    });

    return { recorded: true };
  }
}
