import { IsString, IsOptional, IsDateString, IsIn, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateApiKeyDto {
  @ApiProperty({ example: 'Production API Key' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ example: '2027-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({ example: 'LIVE', enum: ['LIVE', 'SANDBOX'] })
  @IsOptional()
  @IsIn(['LIVE', 'SANDBOX'])
  mode?: 'LIVE' | 'SANDBOX';
}
