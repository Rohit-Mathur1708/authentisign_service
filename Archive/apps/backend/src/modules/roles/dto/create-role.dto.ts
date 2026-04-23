import { IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({ example: 'Editor' })
  @IsString()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: 'Can edit templates and send envelopes' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
