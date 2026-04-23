import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TemplateStatus } from '@signdoc/shared';

const templateStatusValues = Object.values(TemplateStatus);
type TemplateStatusValue = `${TemplateStatus}`;

export class UpdateTemplateDto {
  @ApiPropertyOptional({ example: 'Updated NDA Template' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ example: 'Updated description' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ enum: templateStatusValues, example: TemplateStatus.DRAFT })
  @IsOptional()
  @IsIn(templateStatusValues)
  @MaxLength(50)
  status?: TemplateStatusValue;
}
