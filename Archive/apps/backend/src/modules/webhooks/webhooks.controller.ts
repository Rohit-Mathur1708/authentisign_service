import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WebhooksService } from './webhooks.service';
import { CreateWebhookDto } from './dto/create-webhook.dto';
import { UpdateWebhookDto } from './dto/update-webhook.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId } from '../../common/decorators';

@ApiTags('Webhooks')
@ApiBearerAuth()
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post()
  @ApiOperation({ summary: 'Create a webhook subscription' })
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateWebhookDto) {
    return this.webhooksService.create(tenantId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all webhooks' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.webhooksService.findAll(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get webhook by ID' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.webhooksService.findById(tenantId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a webhook' })
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: UpdateWebhookDto,
  ) {
    return this.webhooksService.update(tenantId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a webhook' })
  delete(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.webhooksService.delete(tenantId, id);
  }

  @Post(':id/deliveries/:deliveryId/retry')
  @ApiOperation({ summary: 'Retry a failed webhook delivery' })
  retryDelivery(
    @CurrentTenantId() tenantId: string,
    @Param('deliveryId') deliveryId: string,
  ) {
    return this.webhooksService.retryDelivery(tenantId, deliveryId);
  }
}
