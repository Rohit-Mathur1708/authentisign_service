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

    return events;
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
