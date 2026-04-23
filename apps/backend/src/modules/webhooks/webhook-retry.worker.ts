import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

const RETRY_INTERVALS = [60_000, 300_000, 900_000, 3600_000, 14400_000]; // 1m, 5m, 15m, 1h, 4h
const POLL_INTERVAL = 30_000; // 30 seconds

@Injectable()
export class WebhookRetryWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WebhookRetryWorker.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.logger.log('Webhook retry worker started');
    this.timer = setInterval(() => this.processRetries(), POLL_INTERVAL);
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async processRetries() {
    try {
      const pendingDeliveries = await this.prisma.webhookDelivery.findMany({
        where: {
          deliveredAt: null,
          failedAt: { not: null },
          nextRetryAt: { lte: new Date() },
          attemptCount: { lt: 5 },
        },
        include: { subscription: true },
        take: 10,
        orderBy: { nextRetryAt: 'asc' },
      });

      if (pendingDeliveries.length === 0) return;

      this.logger.log(`Processing ${pendingDeliveries.length} webhook retries`);

      for (const delivery of pendingDeliveries) {
        if (!delivery.subscription.active || delivery.subscription.deletedAt) {
          // Skip inactive subscriptions
          await this.prisma.webhookDelivery.update({
            where: { id: delivery.id },
            data: {
              failReason: 'Subscription inactive or deleted',
              nextRetryAt: null,
            },
          });
          continue;
        }

        await this.retryDelivery(delivery);
      }
    } catch (err: any) {
      this.logger.error(`Webhook retry worker error: ${err.message}`, err.stack);
    }
  }

  private async retryDelivery(delivery: {
    id: string;
    payload: any;
    attemptCount: number;
    subscription: { id: string; url: string; secret: string };
  }) {
    const body = JSON.stringify(delivery.payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = crypto
      .createHmac('sha256', delivery.subscription.secret)
      .update(`${timestamp}.${body}`)
      .digest('hex');

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(delivery.subscription.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': `t=${timestamp},v1=${signature}`,
          'X-Webhook-Id': delivery.id,
          'X-Webhook-Attempt': (delivery.attemptCount + 1).toString(),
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
          attemptCount: delivery.attemptCount + 1,
          failedAt: null,
          failReason: null,
          nextRetryAt: null,
        },
      });

      this.logger.log(
        `Webhook delivery ${delivery.id} succeeded on attempt ${delivery.attemptCount + 1}`,
      );
    } catch (err: any) {
      const nextAttempt = delivery.attemptCount + 1;
      const retryDelay = RETRY_INTERVALS[Math.min(nextAttempt - 1, RETRY_INTERVALS.length - 1)];

      await this.prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          attemptCount: nextAttempt,
          failedAt: new Date(),
          failReason: err.message,
          nextRetryAt: nextAttempt < 5 ? new Date(Date.now() + retryDelay) : null,
        },
      });

      this.logger.warn(
        `Webhook delivery ${delivery.id} failed attempt ${nextAttempt}: ${err.message}`,
      );
    }
  }
}
