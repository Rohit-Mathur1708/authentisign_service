import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getEnvelopeStats(tenantId: string) {
    const [total, byStatus] = await Promise.all([
      this.prisma.envelope.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.envelope.groupBy({
        by: ['status'],
        where: { tenantId, deletedAt: null },
        _count: { id: true },
      }),
    ]);

    const statusCounts = byStatus.reduce(
      (acc, item) => {
        acc[item.status] = item._count.id;
        return acc;
      },
      {} as Record<string, number>,
    );

    return { total, byStatus: statusCounts };
  }

  async getSigningActivity(tenantId: string, days: number = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const events = await this.prisma.auditEvent.findMany({
      where: {
        tenantId,
        action: { in: ['ENVELOPE_SENT', 'ENVELOPE_COMPLETED', 'ENVELOPE_SIGNED'] as any },
        createdAt: { gte: startDate },
      },
      select: {
        action: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const buckets = new Map<string, { date: string; count: number; sent: number; completed: number; signed: number }>();

    for (let index = days - 1; index >= 0; index -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - index);
      const key = date.toISOString().slice(0, 10);
      buckets.set(key, { date: key, count: 0, sent: 0, completed: 0, signed: 0 });
    }

    for (const event of events) {
      const key = event.createdAt.toISOString().slice(0, 10);
      const bucket = buckets.get(key);

      if (!bucket) {
        continue;
      }

      bucket.count += 1;
      if (event.action === 'ENVELOPE_SENT') {
        bucket.sent += 1;
      }
      if (event.action === 'ENVELOPE_COMPLETED') {
        bucket.completed += 1;
      }
      if (event.action === 'ENVELOPE_SIGNED') {
        bucket.signed += 1;
      }
    }

    return Array.from(buckets.values());
  }

  async getTemplateUsage(tenantId: string) {
    const templates = await this.prisma.template.findMany({
      where: { tenantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        status: true,
        _count: {
          select: { envelopes: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return templates.map((t) => ({
      id: t.id,
      name: t.name,
      status: t.status,
      envelopeCount: t._count.envelopes,
    }));
  }
}
