import { Controller, Get, Put, Delete, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EmailTemplatesService } from './email-templates.service';
import { UpsertEmailTemplateDto } from './dto/upsert-email-template.dto';
import { CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('Email Templates')
@ApiBearerAuth()
@Controller('email-templates')
export class EmailTemplatesController {
  constructor(private readonly emailTemplatesService: EmailTemplatesService) {}

  @Get()
  @RequirePermissions('tenant.read')
  @ApiOperation({ summary: 'List all email templates for tenant' })
  findAll(@CurrentTenantId() tenantId: string) {
    return this.emailTemplatesService.findAll(tenantId);
  }

  @Get(':category')
  @RequirePermissions('tenant.read')
  @ApiOperation({ summary: 'Get email template by category' })
  findByCategory(@CurrentTenantId() tenantId: string, @Param('category') category: string) {
    return this.emailTemplatesService.findByCategory(tenantId, category);
  }

  @Put()
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Create or update an email template' })
  upsert(@CurrentTenantId() tenantId: string, @Body() dto: UpsertEmailTemplateDto) {
    return this.emailTemplatesService.upsert(tenantId, dto);
  }

  @Delete(':category')
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Delete a custom email template' })
  delete(@CurrentTenantId() tenantId: string, @Param('category') category: string) {
    return this.emailTemplatesService.delete(tenantId, category);
  }
}
