import { IsArray, ValidateNested, IsString, IsOptional, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class FieldValueDto {
  @ApiProperty({ description: 'Template field ID' })
  @IsUUID()
  fieldId!: string;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  value!: string;

  @ApiPropertyOptional({ description: 'Base64 signature data for signature fields' })
  @IsOptional()
  @IsString()
  signatureData?: string;
}

export class SubmitFieldValuesDto {
  @ApiProperty({ type: [FieldValueDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldValueDto)
  values!: FieldValueDto[];
}
