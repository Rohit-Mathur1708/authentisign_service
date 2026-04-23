import {
  IsInt,
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsIn,
  Min,
  Max,
  IsJSON,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const FIELD_TYPES = [
  'SIGNATURE',
  'INITIALS',
  'DATE_SIGNED',
  'FULL_NAME',
  'EMAIL',
  'COMPANY',
  'TITLE',
  'TEXT',
  'MULTILINE_TEXT',
  'CHECKBOX',
  'RADIO',
  'DROPDOWN',
  'NUMBER',
  'READONLY',
  'VARIABLE',
];

export class CreateTemplateFieldDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  pageNumber!: number;

  @ApiProperty({ enum: FIELD_TYPES, example: 'SIGNATURE' })
  @IsIn(FIELD_TYPES)
  fieldType!: (typeof FIELD_TYPES)[number];

  @ApiPropertyOptional({ example: 'Signature' })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiProperty({ example: 'signer_1' })
  @IsString()
  recipientRole!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @ApiProperty({ example: 100 })
  @IsNumber()
  x!: number;

  @ApiProperty({ example: 200 })
  @IsNumber()
  y!: number;

  @ApiProperty({ example: 200 })
  @IsNumber()
  width!: number;

  @ApiProperty({ example: 50 })
  @IsNumber()
  height!: number;

  @ApiProperty({ example: 0.15, description: 'Normalized X coordinate (0-1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  normalizedX!: number;

  @ApiProperty({ example: 0.3, description: 'Normalized Y coordinate (0-1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  normalizedY!: number;

  @ApiProperty({ example: 0.3, description: 'Normalized width (0-1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  normalizedWidth!: number;

  @ApiProperty({ example: 0.05, description: 'Normalized height (0-1)' })
  @IsNumber()
  @Min(0)
  @Max(1)
  normalizedHeight!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  defaultValue?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  placeholder?: string;

  @ApiPropertyOptional({ description: 'JSON validation rules' })
  @IsOptional()
  validationRules?: any;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  tabOrder?: number;

  @ApiPropertyOptional({
    example: 'employee_name',
    description:
      'Variable key for VARIABLE fields. Must be snake_case, 1-50 chars. Required when fieldType is VARIABLE.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/^[a-z][a-z0-9_]{0,49}$/, {
    message:
      'variableKey must be snake_case (lowercase letters, numbers, underscores), starting with a letter',
  })
  variableKey?: string;
}
