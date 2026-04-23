import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { buildPaginationMeta } from '../../common/dto/pagination.dto';

export interface CreateAuditEventInput {
  tenantId?: string;
  userId?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  metadata?: any;
  ipAddress?: string;
  userAgent?: string;
  correlationId?: string;
}

export interface AuditFilterQuery {
  page?: number;
  limit?: number;
  action?: string;
  resourceType?: string;
  resourceId?: string;
  startDate?: string;
  endDate?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async create(event: CreateAuditEventInput) {
    return this.prisma.auditEvent.create({
      data: {
        tenantId: event.tenantId,
        userId: event.userId,
        action: event.action as any,
        resourceType: event.resourceType,
        resourceId: event.resourceId,
        metadata: event.metadata,
        ipAddress: event.ipAddress,
        userAgent: event.userAgent,
        correlationId: event.correlationId,
      },
    });
  }

  async findAll(tenantId: string, query: AuditFilterQuery) {
    const {
      page = 1,
      limit = 20,
      action,
      resourceType,
      resourceId,
      startDate,
      endDate,
    } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      ...(action && { action: action as any }),
      ...(resourceType && { resourceType }),
      ...(resourceId && { resourceId }),
      ...(startDate || endDate
        ? {
            createdAt: {
              ...(startDate && { gte: new Date(startDate) }),
              ...(endDate && { lte: new Date(endDate) }),
            },
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditEvent.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }
}
