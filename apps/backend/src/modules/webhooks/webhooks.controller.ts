import { Controller, Get, Post, Patch, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse } from '@nestjs/swagger';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('Webhooks')
@ApiBearerAuth()
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post()
  @RequirePermissions('webhooks.create')
  @ApiOperation({
    summary: 'Create a webhook subscription',
    description:
      'Registers a URL to receive event payloads. Available events: `envelope.sent`, `envelope.completed`, `envelope.voided`, `recipient.completed`, `recipient.declined`.',
  })
  @ApiResponse({
    status: 201,
    description: 'Webhook created',
    schema: {
      example: {
        id: 'uuid',
        url: 'https://example.com/webhook',
        events: ['envelope.sent', 'envelope.completed'],
        active: true,
        secret: 'whsec_...',
        createdAt: '2026-04-06T10:00:00.000Z',
      },
    },
  })
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateWebhookDto) {
    return this.webhooksService.create(tenantId, dto);
  }

  @Get()
  @RequirePermissions('webhooks.read')
  @ApiOperation({ summary: 'List all webhooks' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.webhooksService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermissions('webhooks.read')
  @ApiOperation({ summary: 'Get webhook by ID' })
  @ApiParam({ name: 'id', description: 'Webhook UUID', type: String })
  @ApiResponse({ status: 200, description: 'Webhook details with recent deliveries' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.webhooksService.findById(tenantId, id);
  }

  @Patch(':id')
  @RequirePermissions('webhooks.update')
  @ApiOperation({
    summary: 'Update a webhook',
    description:
      'Update URL, subscribed events, or active status. Set `active: false` to pause delivery without deleting the webhook.',
  })
  @ApiParam({ name: 'id', description: 'Webhook UUID', type: String })
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: UpdateWebhookDto,
  ) {
    return this.webhooksService.update(tenantId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('webhooks.delete')
  @ApiOperation({ summary: 'Delete a webhook' })
  @ApiParam({ name: 'id', description: 'Webhook UUID', type: String })
  @ApiResponse({ status: 200, description: 'Webhook deleted' })
  delete(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.webhooksService.delete(tenantId, id);
  }

  @Post(':id/deliveries/:deliveryId/retry')
  @RequirePermissions('webhooks.update')
  @ApiOperation({ summary: 'Retry a failed webhook delivery' })
  @ApiParam({ name: 'id', description: 'Webhook UUID', type: String })
  @ApiParam({ name: 'deliveryId', description: 'Delivery attempt UUID', type: String })
  @ApiResponse({ status: 201, description: 'Delivery retried' })
  retryDelivery(@CurrentTenantId() tenantId: string, @Param('deliveryId') deliveryId: string) {
    return this.webhooksService.retryDelivery(tenantId, deliveryId);
  }

  @Post(':id/test')
  @RequirePermissions('webhooks.update')
  @ApiOperation({
    summary: 'Send a test webhook delivery',
    description: 'Dispatches a test `ping` event to verify the endpoint URL is reachable.',
  })
  @ApiParam({ name: 'id', description: 'Webhook UUID', type: String })
  @ApiResponse({ status: 201, description: 'Test event dispatched' })
  testDelivery(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.webhooksService.testDelivery(tenantId, id);
  }
}
