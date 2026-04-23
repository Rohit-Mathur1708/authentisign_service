import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

type StripeClient = InstanceType<typeof Stripe>;

const PLAN_PRICES: Record<string, { amount: number; name: string }> = {
  starter: { amount: 2999, name: 'Starter Plan' },
  professional: { amount: 7999, name: 'Professional Plan' },
  enterprise: { amount: 19999, name: 'Enterprise Plan' },
};

@Injectable()
export class StripeService implements OnModuleInit {
  private stripe: StripeClient | null = null;
  private webhookSecret: string | null = null;
  private readonly logger = new Logger(StripeService.name);

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const secretKey = this.config.get<string>('STRIPE_SECRET_KEY');
    if (secretKey) {
      this.stripe = new Stripe(secretKey);
      this.webhookSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET') || null;
      this.logger.log('Stripe initialized successfully');
    } else {
      this.logger.warn('STRIPE_SECRET_KEY not set — Stripe features disabled');
    }
  }

  get isEnabled(): boolean {
    return this.stripe !== null;
  }

  async getOrCreateCustomer(tenantId: string, email: string, name?: string): Promise<string> {
    if (!this.stripe) throw new Error('Stripe not configured');

    // Search for existing customer by metadata
    const existing = await this.stripe.customers.list({
      limit: 1,
      email,
    });

    if (existing.data.length > 0) {
      return existing.data[0].id;
    }

    const customer = await this.stripe.customers.create({
      email,
      name: name || undefined,
      metadata: { tenantId },
    });

    return customer.id;
  }

  async createCheckoutSession(opts: {
    tenantId: string;
    plan: string;
    customerId: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string; sessionId: string }> {
    if (!this.stripe) throw new Error('Stripe not configured');

    const planInfo = PLAN_PRICES[opts.plan];
    if (!planInfo) {
      throw new Error(`Invalid plan for Stripe checkout: ${opts.plan}`);
    }

    const session = await this.stripe.checkout.sessions.create({
      customer: opts.customerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: planInfo.name,
              description: `AuthentiSign ${planInfo.name} — monthly subscription`,
            },
            unit_amount: planInfo.amount,
            recurring: { interval: 'month' },
          },
          quantity: 1,
        },
      ],
      metadata: {
        tenantId: opts.tenantId,
        plan: opts.plan,
      },
      success_url: opts.successUrl,
      cancel_url: opts.cancelUrl,
    });

    return { url: session.url!, sessionId: session.id };
  }

  async createPortalSession(customerId: string, returnUrl: string): Promise<{ url: string }> {
    if (!this.stripe) throw new Error('Stripe not configured');

    const session = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return { url: session.url };
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): any {
    if (!this.stripe) throw new Error('Stripe not configured');
    if (!this.webhookSecret) throw new Error('Stripe webhook secret not configured');

    return this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
  }
}
