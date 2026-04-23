import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const PLAN_DEFAULTS: Record<string, { envelopeQuota: number; apiKeyQuota: number; userQuota: number }> = {
  free: { envelopeQuota: 50, apiKeyQuota: 2, userQuota: 5 },
  starter: { envelopeQuota: 200, apiKeyQuota: 5, userQuota: 15 },
  professional: { envelopeQuota: 1000, apiKeyQuota: 20, userQuota: 50 },
  enterprise: { envelopeQuota: -1, apiKeyQuota: -1, userQuota: -1 },
};

@Injectable()
export class QuotaService {
  constructor(private readonly prisma: PrismaService) {}

  private async getPlanQuotas(tenantId: string) {
    let plan = await this.prisma.billingPlan.findUnique({ where: { tenantId } });
    if (!plan) {
      // Auto-create free plan
      plan = await this.prisma.billingPlan.create({
        data: {
          tenantId,
          plan: 'free',
          ...PLAN_DEFAULTS.free,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    }
    return plan;
  }

  async checkEnvelopeQuota(tenantId: string): Promise<void> {
    const plan = await this.getPlanQuotas(tenantId);
    if (plan.envelopeQuota === -1) return; // unlimited

    const count = await this.prisma.envelope.count({
      where: { tenantId, deletedAt: null },
    });

    if (count >= plan.envelopeQuota) {
      throw new ForbiddenException(
        `Envelope quota reached (${count}/${plan.envelopeQuota}). Upgrade your plan to create more envelopes.`,
      );
    }
  }

  async checkApiKeyQuota(tenantId: string): Promise<void> {
    const plan = await this.getPlanQuotas(tenantId);
    if (plan.apiKeyQuota === -1) return;

    const count = await this.prisma.apiKey.count({
      where: { tenantId, revoked: false },
    });

    if (count >= plan.apiKeyQuota) {
      throw new ForbiddenException(
        `API key quota reached (${count}/${plan.apiKeyQuota}). Upgrade your plan to create more API keys.`,
      );
    }
  }

  async checkUserQuota(tenantId: string): Promise<void> {
    const plan = await this.getPlanQuotas(tenantId);
    if (plan.userQuota === -1) return;

    const count = await this.prisma.userTenantMembership.count({
      where: { tenantId },
    });

    if (count >= plan.userQuota) {
      throw new ForbiddenException(
        `User quota reached (${count}/${plan.userQuota}). Upgrade your plan to invite more users.`,
      );
    }
  }

  async getUsage(tenantId: string) {
    const plan = await this.getPlanQuotas(tenantId);
    const [envelopesUsed, apiKeysUsed, usersUsed] = await Promise.all([
      this.prisma.envelope.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.apiKey.count({ where: { tenantId, revoked: false } }),
      this.prisma.userTenantMembership.count({ where: { tenantId } }),
    ]);

    return {
      plan: plan.plan,
      envelopes: { used: envelopesUsed, quota: plan.envelopeQuota },
      apiKeys: { used: apiKeysUsed, quota: plan.apiKeyQuota },
      users: { used: usersUsed, quota: plan.userQuota },
    };
  }
}
