import { IsArray, ValidateNested, IsString, IsOptional, IsUUID, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

enum SignatureTypeDto {
  DRAWN = 'DRAWN',
  TYPED = 'TYPED',
  UPLOAD = 'UPLOAD',
}

class FieldValueDto {
  @ApiProperty({ description: 'Template field ID' })
  @IsUUID()
  fieldId!: string;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  value!: string;

  @ApiPropertyOptional({ description: 'Base64 signature image data (PNG data URL)' })
  @IsOptional()
  @IsString()
  signatureData?: string;

  @ApiPropertyOptional({ enum: SignatureTypeDto, description: 'Type of signature capture' })
  @IsOptional()
  @IsEnum(SignatureTypeDto)
  signatureType?: SignatureTypeDto;

  @ApiPropertyOptional({ description: 'Typed text value (for TYPED signatures)' })
  @IsOptional()
  @IsString()
  typedValue?: string;

  @ApiPropertyOptional({ description: 'Font family used (for TYPED signatures)' })
  @IsOptional()
  @IsString()
  fontFamily?: string;
}

export class SubmitFieldValuesDto {
  @ApiProperty({ type: [FieldValueDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldValueDto)
  values!: FieldValueDto[];
}
