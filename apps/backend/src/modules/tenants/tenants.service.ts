import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { UpdateBrandingDto } from './dto/update-branding.dto';
import { UpdateSecurityPolicyDto } from './dto/update-security-policy.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction } from '@signdoc/shared';
import {
  normalizeAbsoluteUrl,
  normalizeOrigin,
  validateSigningPathTemplate,
} from '../signing/signing-redirect.util';

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      deletedAt: null,
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { slug: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        include: { branding: true },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async findById(tenantId: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, deletedAt: null },
      include: { branding: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return tenant;
  }

  async update(tenantId: string, dto: UpdateTenantDto) {
    await this.findById(tenantId);

    const updateData = {
      ...dto,
      publicAppBaseUrl: normalizeAbsoluteUrl(dto.publicAppBaseUrl),
      signingRedirectBaseUrl: normalizeAbsoluteUrl(dto.signingRedirectBaseUrl),
      allowedSigningRedirectOrigin: normalizeOrigin(dto.allowedSigningRedirectOrigin),
      defaultSigningPathTemplate: validateSigningPathTemplate(dto.defaultSigningPathTemplate),
    };

    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: updateData,
      include: { branding: true },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TENANT_UPDATED,
        resourceType: 'tenant',
        resourceId: tenantId,
        metadata: {
          publicAppBaseUrl: updateData.publicAppBaseUrl ?? null,
          signingRedirectBaseUrl: updateData.signingRedirectBaseUrl ?? null,
          allowedSigningRedirectOrigin: updateData.allowedSigningRedirectOrigin ?? null,
          defaultSigningPathTemplate: updateData.defaultSigningPathTemplate ?? null,
        },
      },
    });

    return tenant;
  }

  async updateBranding(tenantId: string, dto: UpdateBrandingDto) {
    await this.findById(tenantId);

    const branding = await this.prisma.tenantBranding.upsert({
      where: { tenantId },
      update: dto,
      create: { tenantId, ...dto },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TENANT_UPDATED,
        resourceType: 'tenant-branding',
        resourceId: branding.id,
      },
    });

    return branding;
  }

  async getSecurityPolicy(tenantId: string) {
    await this.findById(tenantId);

    const policy = await this.prisma.tenantSecurityPolicy.findUnique({
      where: { tenantId },
    });

    if (!policy) {
      // Return defaults
      return {
        tenantId,
        mfaRequired: false,
        mfaRequiredForAdmin: false,
        sessionTimeoutMins: 60,
        passwordMinLength: 8,
        passwordRequireUppercase: false,
        passwordRequireLowercase: false,
        passwordRequireNumber: false,
        passwordRequireSpecial: false,
        maxLoginAttempts: 5,
        lockoutDurationMins: 15,
      };
    }

    return policy;
  }

  async updateSecurityPolicy(tenantId: string, dto: UpdateSecurityPolicyDto) {
    await this.findById(tenantId);

    const policy = await this.prisma.tenantSecurityPolicy.upsert({
      where: { tenantId },
      update: dto,
      create: { tenantId, ...dto },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.TENANT_SECURITY_POLICY_UPDATED,
        resourceType: 'tenant-security-policy',
        resourceId: policy.id,
      },
    });

    return policy;
  }
}
