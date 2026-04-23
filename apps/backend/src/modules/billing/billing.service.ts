import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiKeysService } from '../api-keys/api-keys.service';
import { StripeService } from './stripe.service';
import { AuditAction } from '@signdoc/shared';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { ProcessPaymentDto } from './dto/process-payment.dto';
import { CreateCheckoutDto } from './dto/create-checkout.dto';

const VALID_PLANS = ['free', 'starter', 'professional', 'enterprise'];
const PLAN_DEFAULTS: Record<
  string,
  { envelopeQuota: number; apiKeyQuota: number; userQuota: number }
> = {
  free: { envelopeQuota: 50, apiKeyQuota: 2, userQuota: 5 },
  starter: { envelopeQuota: 200, apiKeyQuota: 5, userQuota: 15 },
  professional: { envelopeQuota: 1000, apiKeyQuota: 20, userQuota: 50 },
  enterprise: { envelopeQuota: -1, apiKeyQuota: -1, userQuota: -1 }, // unlimited = -1
};

@Injectable()
export class BillingService implements OnModuleInit {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly apiKeysService: ApiKeysService,
    private readonly stripeService: StripeService,
    private readonly config: ConfigService,
  ) {}

  /**
   * On startup, ensure all system Admin roles have every permission.
   * This fixes the 403 issue for tenants whose Admin role was created
   * before all permissions were seeded.
   */
  async onModuleInit() {
    try {
      const allPermissions = await this.prisma.permission.findMany();
      if (allPermissions.length === 0) return;

      const adminRoles = await this.prisma.role.findMany({
        where: { name: 'Admin', isSystem: true },
        select: { id: true },
      });

      for (const role of adminRoles) {
        const existing = await this.prisma.rolePermission.findMany({
          where: { roleId: role.id },
          select: { permissionId: true },
        });
        const existingIds = new Set(existing.map((e) => e.permissionId));
        const missing = allPermissions.filter((p) => !existingIds.has(p.id));

        if (missing.length > 0) {
          await this.prisma.rolePermission.createMany({
            data: missing.map((p) => ({ roleId: role.id, permissionId: p.id })),
            skipDuplicates: true,
          });
          this.logger.log(
            `Synced ${missing.length} missing permission(s) to Admin role ${role.id}`,
          );
        }
      }
    } catch (err) {
      this.logger.warn('Permission sync skipped (non-fatal)', err);
    }
  }

  async getPlan(tenantId: string) {
    let plan = await this.prisma.billingPlan.findUnique({
      where: { tenantId },
      include: {
        invoices: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!plan) {
      // Auto-create a free plan for existing tenants
      plan = await this.prisma.billingPlan.create({
        data: {
          tenantId,
          plan: 'free',
          ...PLAN_DEFAULTS.free,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
        include: { invoices: true },
      });
    }

    // Fetch usage counts
    const [envelopesUsed, apiKeysUsed, usersUsed] = await Promise.all([
      this.prisma.envelope.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.apiKey.count({ where: { tenantId, revoked: false } }),
      this.prisma.userTenantMembership.count({ where: { tenantId } }),
    ]);

    return {
      ...plan,
      usage: {
        envelopesUsed,
        apiKeysUsed,
        usersUsed,
      },
    };
  }

  async updatePlan(tenantId: string, dto: UpdatePlanDto, userId?: string) {
    if (!VALID_PLANS.includes(dto.plan)) {
      throw new BadRequestException(
        `Invalid plan: ${dto.plan}. Valid plans: ${VALID_PLANS.join(', ')}`,
      );
    }

    const defaults = PLAN_DEFAULTS[dto.plan];

    let plan = await this.prisma.billingPlan.findUnique({ where: { tenantId } });

    if (plan) {
      plan = await this.prisma.billingPlan.update({
        where: { tenantId },
        data: {
          plan: dto.plan,
          envelopeQuota: dto.envelopeQuota ?? defaults.envelopeQuota,
          apiKeyQuota: dto.apiKeyQuota ?? defaults.apiKeyQuota,
          userQuota: dto.userQuota ?? defaults.userQuota,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    } else {
      plan = await this.prisma.billingPlan.create({
        data: {
          tenantId,
          plan: dto.plan,
          envelopeQuota: dto.envelopeQuota ?? defaults.envelopeQuota,
          apiKeyQuota: dto.apiKeyQuota ?? defaults.apiKeyQuota,
          userQuota: dto.userQuota ?? defaults.userQuota,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    }

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId,
        action: AuditAction.BILLING_PLAN_UPDATED,
        resourceType: 'billing_plan',
        resourceId: plan.id,
        metadata: { plan: dto.plan },
      },
    });

    return plan;
  }

  async processPayment(tenantId: string, dto: ProcessPaymentDto, userId?: string) {
    const plan = await this.prisma.billingPlan.findUnique({ where: { tenantId } });
    if (!plan) {
      throw new NotFoundException('No billing plan found. Please set up a plan first.');
    }

    const invoice = await this.prisma.billingInvoice.create({
      data: {
        billingPlanId: plan.id,
        tenantId,
        amount: dto.amount,
        currency: dto.currency || 'USD',
        description: dto.description || `Payment for ${plan.plan} plan`,
        status: 'paid',
        paidAt: new Date(),
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId,
        action: AuditAction.BILLING_PAYMENT_PROCESSED,
        resourceType: 'billing_invoice',
        resourceId: invoice.id,
        metadata: { amount: dto.amount, currency: dto.currency || 'USD' },
      },
    });

    return invoice;
  }

  async processPaymentAndGenerateKey(tenantId: string, dto: ProcessPaymentDto, userId?: string) {
    const invoice = await this.processPayment(tenantId, dto, userId);

    // Auto-generate a LIVE API key after successful payment
    const apiKey = await this.apiKeysService.create(tenantId, {
      name: `Auto-generated key (Payment ${invoice.id.substring(0, 8)})`,
    });

    this.logger.log(`Payment processed and API key auto-generated for tenant ${tenantId}`);

    return {
      invoice,
      apiKey: {
        id: apiKey.id,
        name: apiKey.name,
        key: apiKey.key,
        keyPrefix: apiKey.keyPrefix,
      },
    };
  }

  async getInvoices(tenantId: string, query: { page?: number; limit?: number }) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where = { tenantId };

    const [data, total] = await Promise.all([
      this.prisma.billingInvoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.billingInvoice.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getAvailablePlans() {
    return Object.entries(PLAN_DEFAULTS).map(([name, defaults]) => ({
      name,
      ...defaults,
      price:
        name === 'free' ? 0 : name === 'starter' ? 29.99 : name === 'professional' ? 79.99 : 199.99,
    }));
  }

  // ───── Stripe Integration ─────

  getStripeStatus() {
    return { enabled: this.stripeService.isEnabled };
  }

  async createCheckoutSession(tenantId: string, user: any, dto: CreateCheckoutDto) {
    if (!this.stripeService.isEnabled) {
      throw new BadRequestException(
        'Stripe is not configured. Set STRIPE_SECRET_KEY to enable payments.',
      );
    }

    if (dto.plan === 'free') {
      throw new BadRequestException(
        'Cannot checkout for the free plan. Use the plan update endpoint instead.',
      );
    }

    // Get or create Stripe customer
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    let plan = await this.prisma.billingPlan.findUnique({ where: { tenantId } });
    let customerId = plan?.stripeCustomerId;

    if (!customerId) {
      customerId = await this.stripeService.getOrCreateCustomer(
        tenantId,
        user?.email || 'billing@tenant.local',
        tenant.name,
      );

      // Store the Stripe customer ID
      if (plan) {
        await this.prisma.billingPlan.update({
          where: { tenantId },
          data: { stripeCustomerId: customerId },
        });
      } else {
        plan = await this.prisma.billingPlan.create({
          data: {
            tenantId,
            plan: 'free',
            ...PLAN_DEFAULTS.free,
            stripeCustomerId: customerId,
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        });
      }
    }

    const appUrl = this.config.get<string>('APP_WEB_URL', 'http://localhost:5173');
    const successUrl = dto.successUrl || `${appUrl}/billing?checkout=success&plan=${dto.plan}`;
    const cancelUrl = dto.cancelUrl || `${appUrl}/billing?checkout=cancelled`;

    const session = await this.stripeService.createCheckoutSession({
      tenantId,
      plan: dto.plan,
      customerId,
      successUrl,
      cancelUrl,
    });

    return { url: session.url, sessionId: session.sessionId };
  }

  async createPortalSession(tenantId: string, user: any, returnUrl?: string) {
    if (!this.stripeService.isEnabled) {
      throw new BadRequestException('Stripe is not configured');
    }

    const plan = await this.prisma.billingPlan.findUnique({ where: { tenantId } });
    if (!plan?.stripeCustomerId) {
      throw new BadRequestException(
        'No Stripe customer found for this tenant. Complete a checkout first.',
      );
    }

    const appUrl = this.config.get<string>('APP_WEB_URL', 'http://localhost:5173');
    const url = returnUrl || `${appUrl}/billing`;

    return this.stripeService.createPortalSession(plan.stripeCustomerId, url);
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    if (!this.stripeService.isEnabled) {
      throw new BadRequestException('Stripe is not configured');
    }

    let event: any;
    try {
      event = this.stripeService.constructWebhookEvent(rawBody, signature);
    } catch (err: any) {
      this.logger.error(`Stripe webhook signature verification failed: ${err.message}`);
      throw new BadRequestException('Invalid webhook signature');
    }

    this.logger.log(`Stripe webhook received: ${event.type}`);

    switch (event.type) {
      case 'checkout.session.completed':
        await this.handleCheckoutCompleted(event.data.object);
        break;

      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object);
        break;

      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object);
        break;

      case 'invoice.payment_succeeded':
        await this.handleInvoicePaid(event.data.object);
        break;

      default:
        this.logger.log(`Unhandled Stripe event type: ${event.type}`);
    }

    return { received: true };
  }

  private async handleCheckoutCompleted(session: any) {
    const tenantId = session.metadata?.tenantId;
    const plan = session.metadata?.plan;

    if (!tenantId || !plan) {
      this.logger.warn('Checkout session missing tenantId or plan in metadata');
      return;
    }

    if (!VALID_PLANS.includes(plan)) {
      this.logger.warn(`Invalid plan in checkout metadata: ${plan}`);
      return;
    }

    const defaults = PLAN_DEFAULTS[plan];
    const subscriptionId =
      typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;

    await this.prisma.billingPlan.upsert({
      where: { tenantId },
      update: {
        plan,
        status: 'active',
        ...defaults,
        stripeSubscriptionId: subscriptionId || undefined,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      create: {
        tenantId,
        plan,
        ...defaults,
        stripeCustomerId:
          typeof session.customer === 'string' ? session.customer : session.customer?.id,
        stripeSubscriptionId: subscriptionId || undefined,
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    // Create audit event
    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.BILLING_PLAN_UPDATED,
        resourceType: 'billing_plan',
        resourceId: tenantId,
        metadata: { plan, source: 'stripe_checkout', sessionId: session.id },
      },
    });

    this.logger.log(`Tenant ${tenantId} upgraded to ${plan} via Stripe Checkout`);
  }

  private async handleSubscriptionUpdated(subscription: any) {
    const customerId =
      typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id;
    if (!customerId) return;

    const plan = await this.prisma.billingPlan.findFirst({
      where: { stripeCustomerId: customerId },
    });
    if (!plan) return;

    const statusMap: Record<string, string> = {
      active: 'active',
      past_due: 'past_due',
      canceled: 'cancelled',
      unpaid: 'past_due',
    };

    await this.prisma.billingPlan.update({
      where: { id: plan.id },
      data: {
        status: statusMap[subscription.status] || plan.status,
        stripeSubscriptionId: subscription.id,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
      },
    });
  }

  private async handleSubscriptionDeleted(subscription: any) {
    const customerId =
      typeof subscription.customer === 'string' ? subscription.customer : subscription.customer?.id;
    if (!customerId) return;

    const billingPlan = await this.prisma.billingPlan.findFirst({
      where: { stripeCustomerId: customerId },
    });
    if (!billingPlan) return;

    // Downgrade to free plan
    await this.prisma.billingPlan.update({
      where: { id: billingPlan.id },
      data: {
        plan: 'free',
        status: 'active',
        ...PLAN_DEFAULTS.free,
        stripeSubscriptionId: null,
      },
    });

    this.logger.log(`Tenant ${billingPlan.tenantId} downgraded to free (subscription cancelled)`);
  }

  private async handleInvoicePaid(invoice: any) {
    const customerId =
      typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
    if (!customerId) return;

    const billingPlan = await this.prisma.billingPlan.findFirst({
      where: { stripeCustomerId: customerId },
    });
    if (!billingPlan) return;

    // Record the invoice
    await this.prisma.billingInvoice.create({
      data: {
        billingPlanId: billingPlan.id,
        tenantId: billingPlan.tenantId,
        amount: (invoice.amount_paid || 0) / 100,
        currency: (invoice.currency || 'usd').toUpperCase(),
        description: `Stripe Invoice ${invoice.number || invoice.id}`,
        status: 'paid',
        paidAt: new Date(),
        stripeInvoiceId: invoice.id,
        stripePaymentIntentId:
          typeof invoice.payment_intent === 'string'
            ? invoice.payment_intent
            : invoice.payment_intent?.id || null,
      },
    });
  }
}
