import { Controller, Get, Post, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId } from '../../common/decorators';

@ApiTags('API Keys')
@ApiBearerAuth()
@Controller('api-keys')
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new API key (key is returned only once)' })
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateApiKeyDto) {
    return this.apiKeysService.create(tenantId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all API keys' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.apiKeysService.findAll(tenantId, query);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Revoke an API key' })
  revoke(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.apiKeysService.revoke(tenantId, id);
  }
}
