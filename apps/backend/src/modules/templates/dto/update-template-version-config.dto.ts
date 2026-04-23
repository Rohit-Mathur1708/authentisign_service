import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { MergeFieldScope, RenderingMode, TemplateComponentType } from '@signdoc/shared';

const templateComponentTypeValues = Object.values(TemplateComponentType);
const mergeFieldScopeValues = Object.values(MergeFieldScope);
const renderingModeValues = Object.values(RenderingMode);

type TemplateComponentTypeValue = `${TemplateComponentType}`;
type MergeFieldScopeValue = `${MergeFieldScope}`;
type RenderingModeValue = `${RenderingMode}`;

export class UpdateTemplateComponentDto {
  @ApiPropertyOptional({ example: 'Global Header' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ enum: templateComponentTypeValues, example: TemplateComponentType.HEADER })
  @IsIn(templateComponentTypeValues)
  componentType!: TemplateComponentTypeValue;

  @ApiPropertyOptional({ example: 'global-header' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  key?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  pageNumber?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  orderIndex?: number;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}

export class UpdateTemplateMergeFieldDto {
  @ApiPropertyOptional({ example: 'tenant.name' })
  @IsString()
  @MaxLength(100)
  key!: string;

  @ApiPropertyOptional({ example: 'Tenant Name' })
  @IsString()
  @MaxLength(255)
  label!: string;

  @ApiPropertyOptional({ enum: mergeFieldScopeValues, example: MergeFieldScope.TENANT })
  @IsIn(mergeFieldScopeValues)
  scope!: MergeFieldScopeValue;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @ApiPropertyOptional({ example: 'Authentisign' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  sampleValue?: string;

  @ApiPropertyOptional({ example: 'N/A' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fallbackValue?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}

export class UpdateTemplateVersionConfigDto {
  @ApiPropertyOptional({ enum: renderingModeValues, example: RenderingMode.PDF_OVERLAY })
  @IsOptional()
  @IsIn(renderingModeValues)
  renderingMode?: RenderingModeValue;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  headerConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  footerConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  layoutConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ type: [UpdateTemplateComponentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateTemplateComponentDto)
  components?: UpdateTemplateComponentDto[];

  @ApiPropertyOptional({ type: [UpdateTemplateMergeFieldDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateTemplateMergeFieldDto)
  mergeFields?: UpdateTemplateMergeFieldDto[];

  @ApiPropertyOptional({ description: 'HTML content for BUILDER mode' })
  @IsOptional()
  @IsString()
  builderHtml?: string;

  @ApiPropertyOptional({ description: 'Structured body blocks for BUILDER mode (JSON array)' })
  @IsOptional()
  bodyBlocks?: Record<string, unknown>[];
}
