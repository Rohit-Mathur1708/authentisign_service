import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SubmitFieldValuesDto } from './dto/submit-field-values.dto';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class SigningService {
  constructor(private readonly prisma: PrismaService) {}

  async validateSignerToken(token: string) {
    const recipient = await this.prisma.envelopeRecipient.findUnique({
      where: { accessToken: token },
      include: {
        envelope: {
          include: {
            documents: { include: { sourceAsset: true, templateVersion: { include: { fields: true } } } },
          },
        },
      },
    });

    if (!recipient) {
      throw new UnauthorizedException('Invalid or expired signer token');
    }

    if (recipient.tokenExpiresAt && recipient.tokenExpiresAt < new Date()) {
      throw new UnauthorizedException('Signer token has expired');
    }

    if (recipient.status === 'COMPLETED') {
      throw new BadRequestException('Signing already completed');
    }

    if (recipient.status === 'DECLINED') {
      throw new BadRequestException('Signing was declined');
    }

    if (recipient.envelope.status === 'VOIDED') {
      throw new BadRequestException('Envelope has been voided');
    }

    return recipient;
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
      documents: recipient.envelope.documents.map((doc) => ({
        id: doc.id,
        sourceAsset: doc.sourceAsset,
        fields: doc.templateVersion?.fields?.filter(
          (f) => f.recipientRole === recipient.recipientRole,
        ) || [],
      })),
    };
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

  async submitFieldValues(
    token: string,
    sessionId: string,
    dto: SubmitFieldValuesDto,
  ) {
    const recipient = await this.validateSignerToken(token);

    const session = await this.prisma.signingSession.findFirst({
      where: { id: sessionId, recipientId: recipient.id },
    });

    if (!session) {
      throw new NotFoundException('Signing session not found');
    }

    const document = recipient.envelope.documents[0];
    if (!document) {
      throw new BadRequestException('No document found for this envelope');
    }

    for (const fieldValue of dto.values) {
      await this.prisma.fieldValue.create({
        data: {
          envelopeDocumentId: document.id,
          recipientId: recipient.id,
          templateFieldId: fieldValue.fieldId,
          fieldType: 'SIGNATURE',
          pageNumber: 1,
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          normalizedX: 0,
          normalizedY: 0,
          normalizedWidth: 0,
          normalizedHeight: 0,
          value: fieldValue.value,
        },
      });

      if (fieldValue.signatureData) {
        await this.prisma.signatureArtifact.create({
          data: {
            signingSessionId: sessionId,
            type: 'DRAWN',
            imageData: fieldValue.signatureData,
          },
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
      }
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId: recipient.envelope.tenantId,
        action: AuditAction.SIGNING_SESSION_COMPLETED,
        resourceType: 'signing_session',
        resourceId: sessionId,
      },
    });

    return { completed: true };
  }
}
