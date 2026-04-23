import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiKeysService } from '../api-keys/api-keys.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BillingService } from '../billing/billing.service';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class SuperAdminService {
  private readonly logger = new Logger(SuperAdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly apiKeysService: ApiKeysService,
    private readonly notificationsService: NotificationsService,
    private readonly billingService: BillingService,
  ) {}

  async listTenants(query: { page?: number; limit?: number; search?: string }) {
    const { page = 1, limit = 20, search } = query;
    const skip = (page - 1) * limit;

    const where: any = {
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
        include: {
          branding: true,
          billingPlan: {
            select: {
              plan: true,
              status: true,
              envelopeQuota: true,
              apiKeyQuota: true,
              userQuota: true,
              currentPeriodEnd: true,
            },
          },
          _count: {
            select: { memberships: true, envelopes: true, templates: true, apiKeys: true },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getTenantDetail(tenantId: string) {
    const [tenant, envelopesByStatus] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        include: {
          branding: true,
          securityPolicy: true,
          billingPlan: {
            select: {
              plan: true,
              status: true,
              envelopeQuota: true,
              envelopesUsed: true,
              apiKeyQuota: true,
              userQuota: true,
              currentPeriodEnd: true,
            },
          },
          _count: {
            select: {
              memberships: true,
              envelopes: true,
              templates: true,
              webhooks: true,
              apiKeys: true,
            },
          },
        },
      }),
      this.prisma.envelope.groupBy({
        by: ['status'],
        where: { tenantId, deletedAt: null },
        _count: { status: true },
      }),
    ]);

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const envelopeStatusCounts: Record<string, number> = {};
    for (const group of envelopesByStatus) {
      envelopeStatusCounts[group.status] = group._count.status;
    }

    return { ...tenant, envelopeStatusCounts };
  }

  async listTenantWebhooks(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const webhooks = await this.prisma.webhookSubscription.findMany({
      where: { tenantId, deletedAt: null },
      include: {
        _count: { select: { deliveries: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return { data: webhooks };
  }

  async suspendTenant(tenantId: string, adminUserId: string, reason?: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    if (tenant.deletedAt) {
      throw new BadRequestException('Tenant is already suspended');
    }

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { deletedAt: new Date() },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.TENANT_SUSPENDED,
        resourceType: 'tenant',
        resourceId: tenantId,
        metadata: { reason, suspendedBy: adminUserId },
      },
    });

    return { message: 'Tenant suspended', tenantId };
  }

  async activateTenant(tenantId: string, adminUserId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    if (!tenant.deletedAt) {
      throw new BadRequestException('Tenant is already active');
    }

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { deletedAt: null },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.TENANT_ACTIVATED,
        resourceType: 'tenant',
        resourceId: tenantId,
      },
    });

    return { message: 'Tenant activated', tenantId };
  }

  async listAllUsers(query: { page?: number; limit?: number; search?: string }) {
    const { page = 1, limit = 20, search } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      ...(search && {
        OR: [
          { email: { contains: search, mode: 'insensitive' } },
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          {
            memberships: {
              some: {
                tenant: { name: { contains: search, mode: 'insensitive' } },
              },
            },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          status: true,
          isSuperAdmin: true,
          mfaEnabled: true,
          createdAt: true,
          memberships: {
            select: {
              createdAt: true,
              tenant: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  createdAt: true,
                  branding: {
                    select: {
                      companyName: true,
                      brandName: true,
                    },
                  },
                  billingPlan: {
                    select: {
                      plan: true,
                      status: true,
                      envelopeQuota: true,
                      apiKeyQuota: true,
                      userQuota: true,
                    },
                  },
                },
              },
              role: { select: { name: true } },
            },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getSystemStats() {
    const [tenantCount, userCount, envelopeCount, templateCount, apiKeyCount] = await Promise.all([
      this.prisma.tenant.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.envelope.count({ where: { deletedAt: null } }),
      this.prisma.template.count({ where: { deletedAt: null } }),
      this.prisma.apiKey.count({ where: { revoked: false } }),
    ]);

    return {
      totalTenants: tenantCount,
      totalUsers: userCount,
      totalEnvelopes: envelopeCount,
      totalTemplates: templateCount,
      totalApiKeys: apiKeyCount,
    };
  }

  // === Cross-Tenant API Key Management ===

  /**
   * List ALL API keys across ALL tenants with tenant details and masked key prefixes.
   */
  async listAllApiKeys(query: { page?: number; limit?: number; search?: string }) {
    const { page = 1, limit = 20, search } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { tenant: { name: { contains: search, mode: 'insensitive' } } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.apiKey.findMany({
        where,
        select: {
          id: true,
          name: true,
          keyPrefix: true,
          mode: true,
          lastUsedAt: true,
          expiresAt: true,
          revoked: true,
          revokedAt: true,
          createdAt: true,
          tenant: {
            select: {
              id: true,
              name: true,
              slug: true,
              status: true,
              supportEmail: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.apiKey.count({ where }),
    ]);

    // Mask the key prefixes for privacy: show first 6 chars + ****
    const maskedData = data.map((key) => ({
      ...key,
      maskedKey: key.keyPrefix.substring(0, 6) + '****' + '****',
    }));

    return { data: maskedData, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async createTenantApiKey(
    tenantId: string,
    dto: { name: string; expiresAt?: string; mode?: 'LIVE' | 'SANDBOX' },
    adminUserId: string,
  ) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const result = await this.apiKeysService.create(tenantId, dto, dto.mode || 'LIVE');

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
        resourceType: 'api_key',
        resourceId: result.id,
        metadata: { action: 'create_api_key', keyName: dto.name, mode: dto.mode || 'LIVE' },
      },
    });

    return result;
  }

  async listTenantApiKeys(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const result = await this.apiKeysService.findAll(tenantId, { page: 1, limit: 100 });

    // Mask keys and add tenant info
    const maskedData = result.data.map((key: any) => ({
      ...key,
      maskedKey: key.keyPrefix.substring(0, 6) + '****' + '****',
      tenantName: tenant.name,
    }));

    return { ...result, data: maskedData };
  }

  async revokeTenantApiKey(tenantId: string, apiKeyId: string, adminUserId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const result = await this.apiKeysService.revoke(tenantId, apiKeyId);

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
        resourceType: 'api_key',
        resourceId: apiKeyId,
        metadata: { action: 'revoke_api_key' },
      },
    });

    return result;
  }

  /**
   * Regenerate an API key for a tenant. The new key is sent to the
   * tenant admin's registered email as a privacy measure.
   */
  async regenerateTenantApiKey(tenantId: string, apiKeyId: string, adminUserId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        memberships: {
          where: {
            role: { name: 'Admin' },
          },
          include: {
            user: { select: { email: true, firstName: true, lastName: true } },
          },
          take: 1,
        },
      },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const result = await this.apiKeysService.rotate(tenantId, apiKeyId);

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
        resourceType: 'api_key',
        resourceId: result.id,
        metadata: { action: 'regenerate_api_key', previousKeyId: apiKeyId },
      },
    });

    // Send the new key to the tenant admin's registered email
    const adminMember = tenant.memberships[0];
    if (adminMember?.user?.email) {
      const adminEmail = adminMember.user.email;
      const adminName = `${adminMember.user.firstName} ${adminMember.user.lastName}`;

      try {
        await this.notificationsService.sendEnvelopeNotification(
          tenantId,
          adminEmail,
          'api_key_regenerated',
          `New API Key Generated for ${tenant.name}`,
          `Hello ${adminName},<br><br>` +
            `A new API key has been generated for your organization <strong>${tenant.name}</strong> by a platform administrator.<br><br>` +
            `<strong>Key Name:</strong> ${result.name}<br>` +
            `<strong>New API Key:</strong> <code>${result.key}</code><br>` +
            `<strong>Mode:</strong> ${result.mode}<br><br>` +
            `Please store this key securely. It will not be shown again.<br>` +
            `If you did not request this change, please contact support immediately.`,
          { keyName: result.name, mode: result.mode },
        );
        this.logger.log(`Regenerated API key sent to ${adminEmail} for tenant ${tenantId}`);
      } catch (err) {
        this.logger.warn(`Failed to send regenerated API key email to ${adminEmail}: ${err}`);
      }

      // Do NOT return the raw key to the super admin — it was sent to the tenant admin
      return {
        id: result.id,
        name: result.name,
        keyPrefix: result.keyPrefix,
        mode: result.mode,
        message: `New key generated and sent to ${adminEmail}`,
        sentTo: adminEmail,
        previousKeyId: apiKeyId,
      };
    }

    // Fallback if no admin email found — return key to super admin with warning
    this.logger.warn(`No admin email found for tenant ${tenantId}, returning key to super admin`);
    return {
      ...result,
      message: 'No tenant admin email found. Key returned directly — share securely.',
    };
  }

  async rotateTenantApiKey(tenantId: string, apiKeyId: string, adminUserId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const result = await this.apiKeysService.rotate(tenantId, apiKeyId);

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
        resourceType: 'api_key',
        resourceId: result.id,
        metadata: { action: 'rotate_api_key', previousKeyId: apiKeyId },
      },
    });

    return result;
  }

  // === Tenant Management ===

  async updateTenant(
    tenantId: string,
    data: { name?: string; plan?: string },
    adminUserId: string,
  ) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.plan && { plan: data.plan }),
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
        resourceType: 'tenant',
        resourceId: tenantId,
        metadata: { action: 'update_tenant', changes: data },
      },
    });

    return updated;
  }

  async deleteTenant(tenantId: string, adminUserId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    // Soft delete — set deletedAt permanently
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { deletedAt: new Date() },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
        resourceType: 'tenant',
        resourceId: tenantId,
        metadata: { action: 'delete_tenant' },
      },
    });

    return { message: 'Tenant deleted', tenantId };
  }

  // === User Management ===

  async toggleSuperAdmin(userId: string, isSuperAdmin: boolean, adminUserId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (userId === adminUserId) {
      throw new BadRequestException('Cannot modify your own super admin status');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { isSuperAdmin },
    });

    // Get a tenantId for audit (use the user's default membership)
    const membership = await this.prisma.userTenantMembership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    if (membership) {
      await this.prisma.auditEvent.create({
        data: {
          tenantId: membership.tenantId,
          userId: adminUserId,
          action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
          resourceType: 'user',
          resourceId: userId,
          metadata: { action: isSuperAdmin ? 'promote_super_admin' : 'demote_super_admin' },
        },
      });
    }

    return {
      message: isSuperAdmin ? 'User promoted to super admin' : 'User demoted from super admin',
      userId,
    };
  }

  async getUserDetail(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        isSuperAdmin: true,
        mfaEnabled: true,
        createdAt: true,
        memberships: {
          include: {
            tenant: { select: { id: true, name: true, slug: true } },
            role: { select: { name: true } },
          },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async deactivateUser(userId: string, adminUserId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (userId === adminUserId) {
      throw new BadRequestException('Cannot deactivate yourself');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { status: 'DISABLED' },
    });

    const membership = await this.prisma.userTenantMembership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    if (membership) {
      await this.prisma.auditEvent.create({
        data: {
          tenantId: membership.tenantId,
          userId: adminUserId,
          action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
          resourceType: 'user',
          resourceId: userId,
          metadata: { action: 'deactivate_user' },
        },
      });
    }

    return { message: 'User deactivated', userId };
  }

  async activateUser(userId: string, adminUserId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    await this.prisma.user.update({
      where: { id: userId },
      data: { status: 'ACTIVE' },
    });

    const membership = await this.prisma.userTenantMembership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });

    if (membership) {
      await this.prisma.auditEvent.create({
        data: {
          tenantId: membership.tenantId,
          userId: adminUserId,
          action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
          resourceType: 'user',
          resourceId: userId,
          metadata: { action: 'activate_user' },
        },
      });
    }

    return { message: 'User activated', userId };
  }

  // === Audit Log (platform-wide) ===

  async getAuditLogs(query: { page?: number; limit?: number; action?: string; tenantId?: string }) {
    const { page = 1, limit = 20, action, tenantId } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      ...(action && { action }),
      ...(tenantId && { tenantId }),
    };

    const [data, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        include: {
          tenant: { select: { name: true } },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditEvent.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  // === Billing (platform-wide) ===

  async getBillingOverview() {
    const plans = await this.prisma.billingPlan.findMany({
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            slug: true,
            branding: { select: { companyName: true, brandName: true } },
          },
        },
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    const totalRevenue = await this.prisma.billingInvoice.aggregate({
      where: { status: 'paid' },
      _sum: { amount: true },
    });

    const planDistribution = plans.reduce((acc: Record<string, number>, p) => {
      acc[p.plan] = (acc[p.plan] || 0) + 1;
      return acc;
    }, {});

    return {
      totalTenants: plans.length,
      totalRevenue: totalRevenue._sum.amount || 0,
      planDistribution,
      tenantPlans: plans.map((p) => ({
        tenantId: p.tenant.id,
        tenantName: p.tenant.name,
        tenantSlug: p.tenant.slug,
        tenantCompanyName: p.tenant.branding?.companyName || null,
        tenantBrandName: p.tenant.branding?.brandName || null,
        plan: p.plan,
        status: p.status,
        envelopeQuota: p.envelopeQuota,
        apiKeyQuota: p.apiKeyQuota,
        userQuota: p.userQuota,
        currentPeriodEnd: p.currentPeriodEnd,
        recentInvoices: p.invoices,
      })),
    };
  }

  async getTenantBilling(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    return this.billingService.getPlan(tenantId);
  }

  async updateTenantBilling(
    tenantId: string,
    data: { plan: string; envelopeQuota?: number; apiKeyQuota?: number; userQuota?: number },
    adminUserId: string,
  ) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const result = await this.billingService.updatePlan(tenantId, data, adminUserId);

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: adminUserId,
        action: AuditAction.SUPER_ADMIN_TENANT_ACTION,
        resourceType: 'billing_plan',
        resourceId: result.id,
        metadata: { action: 'update_tenant_billing', changes: data },
      },
    });

    return result;
  }
}
