import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEnvelopeDto } from './dto/create-envelope.dto';
import { VoidEnvelopeDto } from './dto/void-envelope.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction } from '@signdoc/shared';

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

@Injectable()
export class EnvelopesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async create(tenantId: string, userId: string, dto: CreateEnvelopeDto) {
    return this.prisma.$transaction(async (tx) => {
      const envelope = await tx.envelope.create({
        data: {
          tenantId,
          templateId: dto.templateId,
          subject: dto.subject,
          message: dto.message,
          createdById: userId,
          expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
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

      return this.findById(tenantId, envelope.id);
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

    const signerSecret = this.config.get<string>('SIGNER_TOKEN_SECRET');
    const signerExpiration = this.config.get<string>('SIGNER_TOKEN_EXPIRATION', '72h');

    // Generate signer tokens for each recipient
    for (const recipient of envelope.recipients) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + this.parseHours(signerExpiration));

      await this.prisma.envelopeRecipient.update({
        where: { id: recipient.id },
        data: {
          accessToken: token,
          tokenExpiresAt: expiresAt,
          status: 'SENT',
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

    return updated;
  }

  async remind(tenantId: string, envelopeId: string) {
    const envelope = await this.findById(tenantId, envelopeId);

    if (!['SENT', 'DELIVERED', 'IN_PROGRESS'].includes(envelope.status)) {
      throw new BadRequestException('Cannot send reminders for this envelope status');
    }

    // Send reminder notifications to pending recipients
    const pendingRecipients = envelope.recipients.filter(
      (r: any) => !['COMPLETED', 'DECLINED', 'VOIDED'].includes(r.status),
    );

    // Log reminders (actual email sending handled by NotificationsService when integrated)
    for (const recipient of pendingRecipients) {
      await this.prisma.notificationLog.create({
        data: {
          tenantId,
          recipientEmail: recipient.email,
          type: 'reminder',
          subject: `Reminder: ${envelope.subject}`,
          status: 'sent',
          metadata: { envelopeId, recipientId: recipient.id },
        },
      });
    }

    return { message: 'Reminders sent', envelopeId, recipientCount: pendingRecipients.length };
  }

  async complete(tenantId: string, envelopeId: string) {
    const envelope = await this.findById(tenantId, envelopeId);
    this.validateStatusTransition(envelope.status, 'COMPLETED');

    return this.prisma.envelope.update({
      where: { id: envelopeId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
      include: { recipients: true },
    });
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
      throw new BadRequestException(
        `Cannot transition from ${currentStatus} to ${targetStatus}`,
      );
    }
  }
}
