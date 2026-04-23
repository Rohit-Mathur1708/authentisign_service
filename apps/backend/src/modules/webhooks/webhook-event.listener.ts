import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { WebhooksService } from './webhooks.service';

/**
 * Listens to domain events emitted via EventEmitter2 and dispatches
 * matching webhook subscriptions automatically.
 */
@Injectable()
export class WebhookEventListener {
  private readonly logger = new Logger(WebhookEventListener.name);

  constructor(private readonly webhooksService: WebhooksService) {}

  @OnEvent('envelope.*', { async: true })
  async handleEnvelopeEvent(payload: { tenantId: string; event: string; data: any }) {
    await this.dispatchSafely(payload);
  }

  @OnEvent('signing.*', { async: true })
  async handleSigningEvent(payload: { tenantId: string; event: string; data: any }) {
    await this.dispatchSafely(payload);
  }

  @OnEvent('template.*', { async: true })
  async handleTemplateEvent(payload: { tenantId: string; event: string; data: any }) {
    await this.dispatchSafely(payload);
  }

  @OnEvent('recipient.*', { async: true })
  async handleRecipientEvent(payload: { tenantId: string; event: string; data: any }) {
    await this.dispatchSafely(payload);
  }

  private async dispatchSafely(payload: { tenantId: string; event: string; data: any }) {
    try {
      this.logger.debug(
        `Dispatching webhook for event: ${payload.event} (tenant: ${payload.tenantId})`,
      );
      await this.webhooksService.dispatch(payload.tenantId, payload.event, {
        event: payload.event,
        timestamp: new Date().toISOString(),
        data: payload.data,
      });
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(
        `Failed to dispatch webhook for event ${payload.event}: ${err.message}`,
        err.stack,
      );
    }
  }
}
