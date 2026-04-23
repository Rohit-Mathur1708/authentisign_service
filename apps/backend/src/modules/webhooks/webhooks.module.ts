import { Module } from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { WebhooksController } from './webhooks.controller';
import { WebhookRetryWorker } from './webhook-retry.worker';
import { WebhookEventListener } from './webhook-event.listener';

@Module({
  controllers: [WebhooksController],
  providers: [WebhooksService, WebhookRetryWorker, WebhookEventListener],
  exports: [WebhooksService],
})
export class WebhooksModule {}
