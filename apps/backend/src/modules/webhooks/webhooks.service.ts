import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateWebhookDto) {
    const secret = crypto.randomBytes(32).toString('hex');

    const webhook = await this.prisma.webhookSubscription.create({
      data: {
        tenantId,
        url: dto.url,
        events: dto.events,
        description: dto.description,
        secret,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.WEBHOOK_CREATED,
        resourceType: 'webhook',
        resourceId: webhook.id,
      },
    });

    return webhook;
  }

  async findAll(tenantId: string, query: PaginationDto) {
    const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where = { tenantId, deletedAt: null };

    const [data, total] = await Promise.all([
      this.prisma.webhookSubscription.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.webhookSubscription.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async findById(tenantId: string, webhookId: string) {
    const webhook = await this.prisma.webhookSubscription.findFirst({
      where: { id: webhookId, tenantId, deletedAt: null },
      include: { deliveries: { orderBy: { createdAt: 'desc' }, take: 10 } },
    });

    if (!webhook) {
      throw new NotFoundException('Webhook not found');
    }

    return webhook;
  }

  async update(tenantId: string, webhookId: string, dto: UpdateWebhookDto) {
    await this.findById(tenantId, webhookId);

    return this.prisma.webhookSubscription.update({
      where: { id: webhookId },
      data: dto,
    });
  }

  async delete(tenantId: string, webhookId: string) {
    await this.findById(tenantId, webhookId);

    await this.prisma.webhookSubscription.update({
      where: { id: webhookId },
      data: { deletedAt: new Date() },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.WEBHOOK_DELETED,
        resourceType: 'webhook',
        resourceId: webhookId,
      },
    });

    return { deleted: true };
  }

  async dispatch(tenantId: string, event: string, payload: any) {
    const subscriptions = await this.prisma.webhookSubscription.findMany({
      where: {
        tenantId,
        active: true,
        deletedAt: null,
        events: { has: event },
      },
    });

    const deliveries = await Promise.all(
      subscriptions.map((sub) =>
        this.prisma.webhookDelivery.create({
          data: {
            subscriptionId: sub.id,
            event,
            payload,
          },
        }),
      ),
    );

    // Deliver webhooks via HTTP with HMAC signing
    for (let i = 0; i < subscriptions.length; i++) {
      const sub = subscriptions[i];
      const delivery = deliveries[i];
      this.deliverWebhook(sub, delivery, payload).catch((err) =>
        this.logger.error(`Webhook delivery failed: ${err.message}`, err.stack),
      );
    }

    return deliveries;
  }

  private async deliverWebhook(
    subscription: { id: string; url: string; secret: string },
    delivery: { id: string },
    payload: any,
  ) {
    const body = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = crypto
      .createHmac('sha256', subscription.secret)
      .update(`${timestamp}.${body}`)
      .digest('hex');

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(subscription.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': `t=${timestamp},v1=${signature}`,
          'X-Webhook-Id': delivery.id,
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      await this.prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          deliveredAt: new Date(),
          responseStatus: response.status,
          attemptCount: 1,
        },
      });
    } catch (err: any) {
      await this.prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          failedAt: new Date(),
          failReason: err.message,
          attemptCount: 1,
          nextRetryAt: new Date(Date.now() + 60_000),
        },
      });
    }
  }

  async retryDelivery(tenantId: string, deliveryId: string) {
    const delivery = await this.prisma.webhookDelivery.findFirst({
      where: { id: deliveryId },
      include: { subscription: true },
    });

    if (!delivery || delivery.subscription.tenantId !== tenantId) {
      throw new NotFoundException('Webhook delivery not found');
    }

    if (delivery.attemptCount >= delivery.maxAttempts) {
      return { message: 'Max retry attempts reached' };
    }

    await this.prisma.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        attemptCount: { increment: 1 },
        nextRetryAt: new Date(),
        failedAt: null,
        failReason: null,
      },
    });

    // Re-deliver the webhook
    this.deliverWebhook(
      {
        id: delivery.subscription.id,
        url: delivery.subscription.url,
        secret: delivery.subscription.secret,
      },
      { id: deliveryId },
      delivery.payload,
    ).catch((err) => this.logger.error(`Webhook retry failed: ${err.message}`, err.stack));

    return { message: 'Retry scheduled' };
  }

  async testDelivery(tenantId: string, webhookId: string) {
    const webhook = await this.findById(tenantId, webhookId);

    const testPayload = {
      event: 'webhook.test',
      webhookId: webhook.id,
      timestamp: new Date().toISOString(),
      data: { message: 'This is a test webhook delivery' },
    };

    const delivery = await this.prisma.webhookDelivery.create({
      data: {
        subscriptionId: webhook.id,
        event: 'webhook.test',
        payload: testPayload,
      },
    });

    await this.deliverWebhook(
      { id: webhook.id, url: webhook.url, secret: webhook.secret },
      { id: delivery.id },
      testPayload,
    ).catch((err) => this.logger.error(`Webhook test delivery failed: ${err.message}`, err.stack));

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.WEBHOOK_TEST_SENT,
        resourceType: 'webhook',
        resourceId: webhookId,
      },
    });

    return { message: 'Test delivery sent', deliveryId: delivery.id };
  }
}
