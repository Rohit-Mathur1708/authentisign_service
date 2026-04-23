import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { buildPaginationMeta } from '../../common/dto/pagination.dto';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async sendEnvelopeNotification(
    tenantId: string,
    recipientEmail: string,
    type: string,
    subject: string,
    metadata?: any,
  ) {
    this.logger.log(`Sending ${type} notification to ${recipientEmail}`);

    // Placeholder for actual email sending
    const log = await this.logNotification(tenantId, recipientEmail, type, subject, metadata);

    // TODO: Integrate with actual email provider (SendGrid, SES, etc.)

    return log;
  }

  async sendReminder(
    tenantId: string,
    recipientEmail: string,
    envelopeSubject: string,
    metadata?: any,
  ) {
    return this.sendEnvelopeNotification(
      tenantId,
      recipientEmail,
      'reminder',
      `Reminder: ${envelopeSubject}`,
      metadata,
    );
  }

  async logNotification(
    tenantId: string,
    recipientEmail: string,
    type: string,
    subject: string,
    metadata?: any,
  ) {
    return this.prisma.notificationLog.create({
      data: {
        tenantId,
        recipientEmail,
        type,
        subject,
        status: 'pending',
        metadata,
      },
    });
  }

  async findAllLogs(tenantId: string, query: { page?: number; limit?: number }) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where = { tenantId };

    const [data, total] = await Promise.all([
      this.prisma.notificationLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notificationLog.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }
}
