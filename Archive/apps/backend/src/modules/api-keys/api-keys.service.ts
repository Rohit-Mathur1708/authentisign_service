import { Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction } from '@signdoc/shared';

const API_KEY_PREFIX = 'sdak_';

@Injectable()
export class ApiKeysService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateApiKeyDto) {
    const rawKey = `${API_KEY_PREFIX}${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = await bcrypt.hash(rawKey, 12);
    const keyPrefix = rawKey.substring(0, 12);

    const apiKey = await this.prisma.apiKey.create({
      data: {
        tenantId,
        name: dto.name,
        keyHash,
        keyPrefix,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
    });

    await this.prisma.auditEvent.create({
      data: { tenantId, action: AuditAction.API_KEY_CREATED, resourceType: 'api_key', resourceId: apiKey.id },
    });

    // Return the raw key only once — it cannot be retrieved again
    return {
      id: apiKey.id,
      name: apiKey.name,
      key: rawKey,
      keyPrefix: apiKey.keyPrefix,
      expiresAt: apiKey.expiresAt,
      createdAt: apiKey.createdAt,
    };
  }

  async findAll(tenantId: string, query: PaginationDto) {
    const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where = { tenantId };

    const [data, total] = await Promise.all([
      this.prisma.apiKey.findMany({
        where,
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          lastUsedAt: true,
          expiresAt: true,
          revoked: true,
          revokedAt: true,
          createdAt: true,
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.apiKey.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async revoke(tenantId: string, apiKeyId: string) {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: { id: apiKeyId, tenantId },
    });

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    const result = await this.prisma.apiKey.update({
      where: { id: apiKeyId },
      data: {
        revoked: true,
        revokedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        revoked: true,
        revokedAt: true,
      },
    });

    await this.prisma.auditEvent.create({
      data: { tenantId, action: AuditAction.API_KEY_REVOKED, resourceType: 'api_key', resourceId: apiKeyId },
    });

    return result;
  }

  async validateKey(rawKey: string) {
    const keyPrefix = rawKey.substring(0, 12);

    const candidates = await this.prisma.apiKey.findMany({
      where: {
        keyPrefix,
        revoked: false,
      },
      include: { tenant: true },
    });

    for (const candidate of candidates) {
      const isValid = await bcrypt.compare(rawKey, candidate.keyHash);
      if (isValid) {
        if (candidate.expiresAt && candidate.expiresAt < new Date()) {
          return null; // Expired
        }

        // Update last used timestamp
        await this.prisma.apiKey.update({
          where: { id: candidate.id },
          data: { lastUsedAt: new Date() },
        });

        return candidate;
      }
    }

    return null;
  }
}
