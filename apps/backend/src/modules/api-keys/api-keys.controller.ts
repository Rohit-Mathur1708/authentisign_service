import { Controller, Get, Post, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse } from '@nestjs/swagger';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('API Keys')
@ApiBearerAuth()
@Controller('api-keys')
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  @RequirePermissions('apikeys.create')
  @ApiOperation({
    summary: 'Create a new API key',
    description:
      'The raw API key value (`key`) is returned ONLY in this response and never again. Store it securely. Use it in the `X-API-Key` header for service-to-service requests.',
  })
  @ApiResponse({
    status: 201,
    description: 'API key created. Key value shown only once.',
    schema: {
      example: {
        id: 'uuid',
        name: 'Production API Key',
        key: 'ask_live_...',
        mode: 'LIVE',
        expiresAt: '2027-01-01T00:00:00.000Z',
        createdAt: '2026-04-06T10:00:00.000Z',
      },
    },
  })
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateApiKeyDto) {
    return this.apiKeysService.create(tenantId, dto, dto.mode || 'LIVE');
  }

  @Get()
  @RequirePermissions('apikeys.read')
  @ApiOperation({ summary: 'List all API keys' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.apiKeysService.findAll(tenantId, query);
  }

  @Delete(':id')
  @RequirePermissions('apikeys.revoke')
  @ApiOperation({
    summary: 'Revoke an API key',
    description:
      'Immediately invalidates the API key. Any requests using this key will receive 401.',
  })
  @ApiParam({ name: 'id', description: 'API Key UUID', type: String })
  @ApiResponse({ status: 200, description: 'Key revoked' })
  revoke(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.apiKeysService.revoke(tenantId, id);
  }

  @Post(':id/rotate')
  @RequirePermissions('apikeys.create')
  @ApiOperation({
    summary: 'Rotate an API key (revoke old, create new)',
    description:
      'Atomically revokes the existing key and creates a new one. The new key value is returned once only.',
  })
  @ApiParam({ name: 'id', description: 'API Key UUID to rotate', type: String })
  @ApiResponse({
    status: 201,
    description: 'Rotated key returned once only',
    schema: { example: { id: 'uuid', key: 'ask_live_...', createdAt: '2026-04-06T11:00:00.000Z' } },
  })
  rotate(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.apiKeysService.rotate(tenantId, id);
  }
}
