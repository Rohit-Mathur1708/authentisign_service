import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class EnvelopeExpirationService {
  private readonly logger = new Logger(EnvelopeExpirationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Runs every hour to check for expired envelopes.
   * Transitions envelopes with an `expiresAt` in the past from
   * SENT/DELIVERED/IN_PROGRESS → EXPIRED, and marks pending recipients as EXPIRED.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async handleExpiredEnvelopes() {
    const now = new Date();
    this.logger.log('Checking for expired envelopes...');

    const expiredEnvelopes = await this.prisma.envelope.findMany({
      where: {
        expiresAt: { lte: now },
        status: { in: ['SENT', 'DELIVERED', 'IN_PROGRESS'] },
        deletedAt: null,
      },
      include: {
        recipients: {
          where: { status: { notIn: ['COMPLETED', 'DECLINED', 'VOIDED'] } },
        },
      },
    });

    if (expiredEnvelopes.length === 0) {
      this.logger.debug('No expired envelopes found');
      return;
    }

    this.logger.log(`Found ${expiredEnvelopes.length} expired envelope(s)`);

    for (const envelope of expiredEnvelopes) {
      try {
        await this.prisma.$transaction(async (tx) => {
          await tx.envelope.update({
            where: { id: envelope.id },
            data: {
              status: 'EXPIRED',
              voidReason: 'Envelope expired',
            },
          });

          if (envelope.recipients.length > 0) {
            await tx.envelopeRecipient.updateMany({
              where: {
                envelopeId: envelope.id,
                status: { notIn: ['COMPLETED', 'DECLINED', 'VOIDED'] },
              },
              data: { status: 'VOIDED' },
            });
          }

          await tx.auditEvent.create({
            data: {
              tenantId: envelope.tenantId,
              action: AuditAction.ENVELOPE_VOIDED,
              resourceType: 'envelope',
              resourceId: envelope.id,
              metadata: { reason: 'auto-expired', expiresAt: envelope.expiresAt?.toISOString() },
            },
          });
        });

        this.eventEmitter.emit('envelope.expired', {
          tenantId: envelope.tenantId,
          event: 'envelope.expired',
          data: {
            envelopeId: envelope.id,
            subject: envelope.subject,
            expiresAt: envelope.expiresAt,
          },
        });

        this.logger.log(`Expired envelope: ${envelope.id}`);
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        this.logger.error(`Failed to expire envelope ${envelope.id}: ${err.message}`, err.stack);
      }
    }
  }
}
