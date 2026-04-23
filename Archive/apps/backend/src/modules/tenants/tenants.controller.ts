import { Controller, Get, Patch, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { UpdateBrandingDto } from './dto/update-branding.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId } from '../../common/decorators';

@ApiTags('Tenants')
@ApiBearerAuth()
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get()
  @ApiOperation({ summary: 'List all tenants' })
  findAll(@Query() query: PaginationDto) {
    return this.tenantsService.findAll(query);
  }

  @Get('current')
  @ApiOperation({ summary: 'Get current tenant details' })
  findCurrent(@CurrentTenantId() tenantId: string) {
    return this.tenantsService.findById(tenantId);
  }

  @Patch('current')
  @ApiOperation({ summary: 'Update current tenant' })
  update(@CurrentTenantId() tenantId: string, @Body() dto: UpdateTenantDto) {
    return this.tenantsService.update(tenantId, dto);
  }

  @Patch('current/branding')
  @ApiOperation({ summary: 'Update tenant branding' })
  updateBranding(@CurrentTenantId() tenantId: string, @Body() dto: UpdateBrandingDto) {
    return this.tenantsService.updateBranding(tenantId, dto);
  }
}
