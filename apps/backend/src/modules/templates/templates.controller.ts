import { Controller, Get, Post, Patch, Body, Param, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';
import { TemplatesService } from './templates.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { PublishTemplateDto } from './dto/publish-template.dto';
import { CreateTemplateFieldDto } from './dto/create-template-field.dto';
import { UpdateTemplateVersionConfigDto } from './dto/update-template-version-config.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser, CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('Templates')
@ApiBearerAuth()
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Post()
  @RequirePermissions('templates.create')
  @ApiOperation({
    summary: 'Create a new template',
    description:
      'Creates a template in DRAFT status. For PDF-based templates set `renderingMode: PDF_OVERLAY` and supply a `documentAssetId`. Add fields via POST /:id/versions/:versionId/fields, then publish via POST /:id/publish.',
  })
  @ApiResponse({
    status: 201,
    description: 'Template created in DRAFT status',
    schema: {
      example: {
        id: 'uuid',
        name: 'NDA Template',
        status: 'DRAFT',
        renderingMode: 'PDF_OVERLAY',
        documentAssetId: 'uuid',
        createdAt: '2026-04-06T10:00:00.000Z',
      },
    },
  })
  create(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: { id: string },
    @Body() dto: CreateTemplateDto,
  ) {
    return this.templatesService.create(tenantId, user.id, dto);
  }

  @Get()
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'List all templates' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.templatesService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'Get template by ID' })
  @ApiParam({ name: 'id', description: 'Template UUID', type: String })
  @ApiResponse({ status: 200, description: 'Template details with current version info' })
  @ApiResponse({ status: 404, description: 'Template not found' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.templatesService.findById(tenantId, id);
  }

  @Patch(':id')
  @RequirePermissions('templates.update')
  @ApiOperation({ summary: 'Update a template' })
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templatesService.update(tenantId, id, dto);
  }

  @Post(':id/publish')
  @RequirePermissions('templates.publish')
  @ApiOperation({
    summary: 'Publish the latest version of a template',
    description:
      'Transitions template status from DRAFT to PUBLISHED. Creates a TemplateVersion snapshot. The template can now be used to create envelopes.',
  })
  @ApiParam({ name: 'id', description: 'Template UUID', type: String })
  @ApiResponse({
    status: 201,
    description: 'Template published',
    schema: {
      example: {
        id: 'uuid',
        status: 'PUBLISHED',
        currentVersionId: 'uuid',
        publishedAt: '2026-04-06T10:20:00.000Z',
      },
    },
  })
  @ApiResponse({ status: 409, description: 'Template has no fields or already published' })
  publish(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: PublishTemplateDto,
  ) {
    return this.templatesService.publish(tenantId, id, dto);
  }

  @Post(':id/archive')
  @RequirePermissions('templates.update')
  @ApiOperation({ summary: 'Archive a template' })
  archive(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.templatesService.archive(tenantId, id);
  }

  @Post(':id/unarchive')
  @RequirePermissions('templates.update')
  @ApiOperation({ summary: 'Unarchive a template (restore to DRAFT)' })
  unarchive(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.templatesService.unarchive(tenantId, id);
  }

  @Post(':id/clone')
  @RequirePermissions('templates.create')
  @ApiOperation({
    summary: 'Clone a template',
    description:
      'Creates an exact copy of the template in DRAFT status. All versions and fields are duplicated.',
  })
  @ApiParam({ name: 'id', description: 'Template UUID to clone', type: String })
  @ApiResponse({ status: 201, description: 'Cloned template in DRAFT status' })
  clone(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.templatesService.clone(tenantId, id, user.id);
  }

  @Get(':id/versions')
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'Get all versions of a template' })
  @ApiParam({ name: 'id', description: 'Template UUID', type: String })
  getVersions(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.templatesService.getVersions(tenantId, id);
  }

  @Get(':id/versions/:versionId')
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'Get a specific template version' })
  @ApiParam({ name: 'id', description: 'Template UUID', type: String })
  @ApiParam({ name: 'versionId', description: 'Template version UUID', type: String })
  getVersion(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
  ) {
    return this.templatesService.getVersion(tenantId, id, versionId);
  }

  @Get(':id/versions/:versionId/fields')
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'Get fields for a template version' })
  @ApiParam({ name: 'id', description: 'Template UUID', type: String })
  @ApiParam({ name: 'versionId', description: 'Template version UUID', type: String })
  @ApiResponse({ status: 200, description: 'List of field definitions for this version' })
  getFields(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
  ) {
    return this.templatesService.getVersion(tenantId, id, versionId).then((v) => v.fields);
  }

  @Post(':id/versions/:versionId/fields')
  @Post(':id/versions/:versionId/fields')
  @RequirePermissions('templates.update')
  @ApiOperation({
    summary: 'Add fields to a template version',
    description:
      'Replaces all fields for the version with the provided array. Fields use normalized coordinates (0-1 range relative to page dimensions) for device/resolution independence. Use fieldType VARIABLE with a unique variableKey to define API-prefillable fields (max 10 per template). Variable field values are set at envelope creation via the `variables` parameter.',
  })
  @ApiParam({ name: 'id', description: 'Template UUID', type: String })
  @ApiParam({ name: 'versionId', description: 'Template version UUID', type: String })
  @ApiBody({ type: [CreateTemplateFieldDto], description: 'Array of field definitions' })
  @ApiResponse({ status: 201, description: 'Fields saved to version' })
  addFields(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Body() fields: CreateTemplateFieldDto[],
  ) {
    return this.templatesService.addFieldsToVersion(tenantId, id, versionId, fields);
  }

  @Patch(':id/versions/:versionId/config')
  @RequirePermissions('templates.update')
  @ApiOperation({ summary: 'Update layout, components, and merge fields for a template version' })
  updateVersionConfig(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Body() dto: UpdateTemplateVersionConfigDto,
  ) {
    return this.templatesService.updateVersionConfig(tenantId, id, versionId, dto);
  }
}
