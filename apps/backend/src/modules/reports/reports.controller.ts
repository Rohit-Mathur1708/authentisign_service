import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('envelope-stats')
  @RequirePermissions('reports.read')
  @ApiOperation({ summary: 'Get envelope statistics' })
  getEnvelopeStats(@CurrentTenantId() tenantId: string) {
    return this.reportsService.getEnvelopeStats(tenantId);
  }

  @Get('signing-activity')
  @RequirePermissions('reports.read')
  @ApiOperation({ summary: 'Get signing activity over time' })
  @ApiQuery({ name: 'days', required: false, type: Number })
  getSigningActivity(@CurrentTenantId() tenantId: string, @Query('days') days?: number) {
    return this.reportsService.getSigningActivity(tenantId, days ? Number(days) : 30);
  }

  @Get('template-usage')
  @RequirePermissions('reports.read')
  @ApiOperation({ summary: 'Get template usage statistics' })
  getTemplateUsage(@CurrentTenantId() tenantId: string) {
    return this.reportsService.getTemplateUsage(tenantId);
  }
}
