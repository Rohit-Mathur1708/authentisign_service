import {
  IsString,
  IsUUID,
  IsOptional,
  IsArray,
  ValidateNested,
  IsEmail,
  IsIn,
  IsInt,
  IsDateString,
  IsObject,
  Min,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class RecipientDto {
  @ApiProperty({ example: 'signer@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ enum: ['SIGNER', 'APPROVER', 'CC', 'VIEWER'], default: 'SIGNER' })
  @IsOptional()
  @IsIn(['SIGNER', 'APPROVER', 'CC', 'VIEWER'])
  recipientType?: string;

  @ApiProperty({ example: 'signer_1' })
  @IsString()
  recipientRole!: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  routingOrder?: number;
}

export class CreateEnvelopeDto {
  @ApiPropertyOptional({ description: 'Template ID to base envelope on' })
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @ApiProperty({ example: 'Please sign this NDA' })
  @IsString()
  @MaxLength(500)
  subject!: string;

  @ApiPropertyOptional({ example: 'Please review and sign the attached document.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  message?: string;

  @ApiPropertyOptional({
    example: '/esign/envelope/{redirectToken}',
    description:
      'Optional tenant-defined redirect path template used when signer emails should land on the tenant domain',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  signingRedirectPath?: string;

  @ApiProperty({ type: [RecipientDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecipientDto)
  recipients!: RecipientDto[];

  @ApiPropertyOptional({ example: '2026-04-24T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({
    example: { employee_name: 'Jane Smith', employee_id: 'EMP-1234' },
    description:
      'Key-value pairs for VARIABLE fields defined in the template. Keys must match variableKey values on template fields.',
  })
  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;
}
