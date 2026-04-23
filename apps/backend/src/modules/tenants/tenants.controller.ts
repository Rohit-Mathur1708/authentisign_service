import { Controller, Get, Patch, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { TenantsService } from './tenants.service';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { UpdateBrandingDto } from './dto/update-branding.dto';
import { UpdateSecurityPolicyDto } from './dto/update-security-policy.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('Tenants')
@ApiBearerAuth()
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get()
  @RequirePermissions('tenant.read')
  @ApiOperation({ summary: 'List all tenants' })
  findAll(@Query() query: PaginationDto) {
    return this.tenantsService.findAll(query);
  }

  @Get('current')
  @RequirePermissions('tenant.read')
  @ApiOperation({
    summary: 'Get current tenant details',
    description:
      'Returns the full tenant profile including branding, feature flags, and subscription plan.',
  })
  @ApiResponse({
    status: 200,
    description: 'Tenant details',
    schema: {
      example: {
        id: 'uuid',
        name: 'Acme Corp',
        slug: 'acme-corp',
        status: 'ACTIVE',
        branding: { logoUrl: null, primaryColor: '#3B82F6', companyName: 'Acme Corp' },
        createdAt: '2026-04-06T10:00:00.000Z',
      },
    },
  })
  findCurrent(@CurrentTenantId() tenantId: string) {
    return this.tenantsService.findById(tenantId);
  }

  @Patch('current')
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Update current tenant' })
  @ApiResponse({ status: 200, description: 'Tenant updated' })
  update(@CurrentTenantId() tenantId: string, @Body() dto: UpdateTenantDto) {
    return this.tenantsService.update(tenantId, dto);
  }

  @Patch('current/branding')
  @RequirePermissions('tenant.branding')
  @ApiOperation({
    summary: 'Update tenant branding',
    description:
      'Set logo, primary color, and company name. These values are used in signing invitation emails and the embedded signing experience.',
  })
  @ApiResponse({ status: 200, description: 'Branding updated' })
  updateBranding(@CurrentTenantId() tenantId: string, @Body() dto: UpdateBrandingDto) {
    return this.tenantsService.updateBranding(tenantId, dto);
  }

  @Get('current/security-policy')
  @RequirePermissions('tenant.read')
  @ApiOperation({ summary: 'Get tenant security policy' })
  @ApiResponse({
    status: 200,
    description: 'Current security policy settings',
    schema: {
      example: {
        mfaRequired: false,
        allowedDomains: ['acme.com'],
        sessionTimeoutMinutes: 60,
        maxLoginAttempts: 5,
      },
    },
  })
  getSecurityPolicy(@CurrentTenantId() tenantId: string) {
    return this.tenantsService.getSecurityPolicy(tenantId);
  }

  @Patch('current/security-policy')
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Update tenant security policy' })
  @ApiResponse({ status: 200, description: 'Security policy updated' })
  updateSecurityPolicy(@CurrentTenantId() tenantId: string, @Body() dto: UpdateSecurityPolicyDto) {
    return this.tenantsService.updateSecurityPolicy(tenantId, dto);
  }
}
