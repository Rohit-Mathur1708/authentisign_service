import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TemplatesService } from './templates.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { PublishTemplateDto } from './dto/publish-template.dto';
import { CreateTemplateFieldDto } from './dto/create-template-field.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser, CurrentTenantId } from '../../common/decorators';

@ApiTags('Templates')
@ApiBearerAuth()
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new template' })
  create(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateTemplateDto,
  ) {
    return this.templatesService.create(tenantId, user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all templates' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.templatesService.findAll(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get template by ID' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.templatesService.findById(tenantId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a template' })
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templatesService.update(tenantId, id, dto);
  }

  @Post(':id/publish')
  @ApiOperation({ summary: 'Publish the latest version of a template' })
  publish(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: PublishTemplateDto,
  ) {
    return this.templatesService.publish(tenantId, id, dto);
  }

  @Post(':id/archive')
  @ApiOperation({ summary: 'Archive a template' })
  archive(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.templatesService.archive(tenantId, id);
  }

  @Post(':id/clone')
  @ApiOperation({ summary: 'Clone a template' })
  clone(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    return this.templatesService.clone(tenantId, id, user.id);
  }

  @Get(':id/versions')
  @ApiOperation({ summary: 'Get all versions of a template' })
  getVersions(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.templatesService.getVersions(tenantId, id);
  }

  @Get(':id/versions/:versionId')
  @ApiOperation({ summary: 'Get a specific template version' })
  getVersion(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
  ) {
    return this.templatesService.getVersion(tenantId, id, versionId);
  }

  @Post(':id/versions/:versionId/fields')
  @ApiOperation({ summary: 'Add fields to a template version' })
  addFields(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Param('versionId') versionId: string,
    @Body() fields: CreateTemplateFieldDto[],
  ) {
    return this.templatesService.addFieldsToVersion(tenantId, id, versionId, fields);
  }
}
