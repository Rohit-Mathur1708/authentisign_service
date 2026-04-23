import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SuperAdminService } from './super-admin.service';
import { SuperAdminGuard } from './super-admin.guard';
import { CurrentUser } from '../../common/decorators';

@ApiTags('Super Admin')
@ApiBearerAuth()
@UseGuards(SuperAdminGuard)
@Controller('super-admin')
export class SuperAdminController {
  constructor(private readonly superAdminService: SuperAdminService) {}

  // === System Stats ===

  @Get('stats')
  @ApiOperation({ summary: 'Get system-wide statistics' })
  getStats() {
    return this.superAdminService.getSystemStats();
  }

  // === Tenant Management ===

  @Get('tenants')
  @ApiOperation({ summary: 'List all tenants across system' })
  listTenants(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ) {
    return this.superAdminService.listTenants({
      page: Number(page) || 1,
      limit: Number(limit) || 20,
      search,
    });
  }

  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get tenant details' })
  getTenantDetail(@Param('id') id: string) {
    return this.superAdminService.getTenantDetail(id);
  }

  @Patch('tenants/:id')
  @ApiOperation({ summary: 'Update tenant settings' })
  updateTenant(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() body: { name?: string; plan?: string },
  ) {
    return this.superAdminService.updateTenant(id, body, user.sub);
  }

  @Post('tenants/:id/suspend')
  @ApiOperation({ summary: 'Suspend a tenant' })
  suspendTenant(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body('reason') reason?: string,
  ) {
    return this.superAdminService.suspendTenant(id, user.sub, reason);
  }

  @Post('tenants/:id/activate')
  @ApiOperation({ summary: 'Activate a suspended tenant' })
  activateTenant(@Param('id') id: string, @CurrentUser() user: any) {
    return this.superAdminService.activateTenant(id, user.sub);
  }

  @Delete('tenants/:id')
  @ApiOperation({ summary: 'Delete (soft) a tenant' })
  deleteTenant(@Param('id') id: string, @CurrentUser() user: any) {
    return this.superAdminService.deleteTenant(id, user.sub);
  }

  // === Cross-Tenant API Key Management ===

  // === Cross-Tenant Webhook Visibility ===

  @Get('tenants/:id/webhooks')
  @ApiOperation({ summary: 'List webhooks for a specific tenant' })
  listTenantWebhooks(@Param('id') id: string) {
    return this.superAdminService.listTenantWebhooks(id);
  }

  // === Cross-Tenant API Key Management ===

  @Get('api-keys')
  @ApiOperation({ summary: 'List ALL API keys across all tenants with tenant details (masked)' })
  listAllApiKeys(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ) {
    return this.superAdminService.listAllApiKeys({
      page: Number(page) || 1,
      limit: Number(limit) || 20,
      search,
    });
  }

  @Get('tenants/:id/api-keys')
  @ApiOperation({ summary: 'List API keys for a specific tenant' })
  listTenantApiKeys(@Param('id') id: string) {
    return this.superAdminService.listTenantApiKeys(id);
  }

  @Post('tenants/:id/api-keys')
  @ApiOperation({ summary: 'Create API key for a specific tenant' })
  createTenantApiKey(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body() body: { name: string; expiresAt?: string; mode?: 'LIVE' | 'SANDBOX' },
  ) {
    return this.superAdminService.createTenantApiKey(id, body, user.sub);
  }

  @Delete('tenants/:tenantId/api-keys/:keyId')
  @ApiOperation({ summary: 'Revoke an API key for a specific tenant' })
  revokeTenantApiKey(
    @Param('tenantId') tenantId: string,
    @Param('keyId') keyId: string,
    @CurrentUser() user: any,
  ) {
    return this.superAdminService.revokeTenantApiKey(tenantId, keyId, user.sub);
  }

  @Post('tenants/:tenantId/api-keys/:keyId/regenerate')
  @ApiOperation({ summary: 'Regenerate an API key — new key is emailed to tenant admin' })
  regenerateTenantApiKey(
    @Param('tenantId') tenantId: string,
    @Param('keyId') keyId: string,
    @CurrentUser() user: any,
  ) {
    return this.superAdminService.regenerateTenantApiKey(tenantId, keyId, user.sub);
  }

  @Post('tenants/:tenantId/api-keys/:keyId/rotate')
  @ApiOperation({ summary: 'Rotate an API key for a specific tenant' })
  rotateTenantApiKey(
    @Param('tenantId') tenantId: string,
    @Param('keyId') keyId: string,
    @CurrentUser() user: any,
  ) {
    return this.superAdminService.rotateTenantApiKey(tenantId, keyId, user.sub);
  }

  // === User Management ===

  @Get('users')
  @ApiOperation({ summary: 'List all users across system' })
  listUsers(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ) {
    return this.superAdminService.listAllUsers({
      page: Number(page) || 1,
      limit: Number(limit) || 20,
      search,
    });
  }

  @Get('users/:id')
  @ApiOperation({ summary: 'Get user detail' })
  getUserDetail(@Param('id') id: string) {
    return this.superAdminService.getUserDetail(id);
  }

  @Post('users/:id/promote')
  @ApiOperation({ summary: 'Promote user to super admin' })
  promoteUser(@Param('id') id: string, @CurrentUser() user: any) {
    return this.superAdminService.toggleSuperAdmin(id, true, user.sub);
  }

  @Post('users/:id/demote')
  @ApiOperation({ summary: 'Demote user from super admin' })
  demoteUser(@Param('id') id: string, @CurrentUser() user: any) {
    return this.superAdminService.toggleSuperAdmin(id, false, user.sub);
  }

  @Post('users/:id/deactivate')
  @ApiOperation({ summary: 'Deactivate a user' })
  deactivateUser(@Param('id') id: string, @CurrentUser() user: any) {
    return this.superAdminService.deactivateUser(id, user.sub);
  }

  @Post('users/:id/activate')
  @ApiOperation({ summary: 'Activate a user' })
  activateUser(@Param('id') id: string, @CurrentUser() user: any) {
    return this.superAdminService.activateUser(id, user.sub);
  }

  // === Platform Audit Logs ===

  @Get('audit')
  @ApiOperation({ summary: 'Get platform-wide audit logs' })
  getAuditLogs(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('action') action?: string,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.superAdminService.getAuditLogs({
      page: Number(page) || 1,
      limit: Number(limit) || 20,
      action,
      tenantId,
    });
  }

  // === Billing Overview ===

  @Get('billing/overview')
  @ApiOperation({ summary: 'Get platform-wide billing overview' })
  getBillingOverview() {
    return this.superAdminService.getBillingOverview();
  }

  @Get('tenants/:id/billing')
  @ApiOperation({ summary: 'Get billing details for a specific tenant' })
  getTenantBilling(@Param('id') id: string) {
    return this.superAdminService.getTenantBilling(id);
  }

  @Patch('tenants/:id/billing')
  @ApiOperation({ summary: 'Update tenant billing plan (super admin override)' })
  updateTenantBilling(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Body()
    body: { plan: string; envelopeQuota?: number; apiKeyQuota?: number; userQuota?: number },
  ) {
    return this.superAdminService.updateTenantBilling(id, body, user.sub);
  }
}
