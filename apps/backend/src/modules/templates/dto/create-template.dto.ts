import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MergeFieldScope, RenderingMode, TemplateComponentType } from '@signdoc/shared';

const renderingModeValues = Object.values(RenderingMode);
type RenderingModeValue = `${RenderingMode}`;

export class CreateTemplateDto {
  @ApiProperty({ example: 'NDA Template' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ example: 'Standard non-disclosure agreement' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'ID of the uploaded document asset (required for PDF_OVERLAY mode)',
  })
  @IsOptional()
  @IsUUID()
  documentAssetId?: string;

  @ApiPropertyOptional({ enum: renderingModeValues, example: RenderingMode.PDF_OVERLAY })
  @IsOptional()
  @IsIn(renderingModeValues)
  renderingMode?: RenderingModeValue;

  @ApiPropertyOptional({ description: 'HTML content for BUILDER mode' })
  @IsOptional()
  @IsString()
  builderHtml?: string;

  @ApiPropertyOptional({ description: 'Structured body blocks for BUILDER mode (JSON array)' })
  @IsOptional()
  bodyBlocks?: Record<string, unknown>[];

  @ApiPropertyOptional({ description: 'Original source file MIME type' })
  @IsOptional()
  @IsString()
  sourceFormat?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  headerConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  footerConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  layoutConfig?: Record<string, unknown>;

  @ApiPropertyOptional({
    example: [
      {
        name: 'Global Header',
        componentType: TemplateComponentType.HEADER,
        config: { text: 'Confidential' },
      },
    ],
  })
  @IsOptional()
  components?: Array<{
    name: string;
    componentType: TemplateComponentType;
    key?: string;
    pageNumber?: number;
    orderIndex?: number;
    config?: Record<string, unknown>;
  }>;

  @ApiPropertyOptional({
    example: [
      {
        key: 'tenant.name',
        label: 'Tenant Name',
        scope: MergeFieldScope.TENANT,
        sampleValue: 'Authentisign',
      },
    ],
  })
  @IsOptional()
  mergeFields?: Array<{
    key: string;
    label: string;
    scope: MergeFieldScope;
    required?: boolean;
    sampleValue?: string;
    fallbackValue?: string;
    config?: Record<string, unknown>;
  }>;
}
