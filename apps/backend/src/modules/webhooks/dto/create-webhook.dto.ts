import { IsString, IsArray, IsOptional, IsUrl, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateWebhookDto {
  @ApiProperty({ example: 'https://example.com/webhook' })
  @IsUrl()
  url!: string;

  @ApiProperty({ type: [String], example: ['envelope.sent', 'envelope.completed'] })
  @IsArray()
  @IsString({ each: true })
  events!: string[];

  @ApiPropertyOptional({ example: 'Notify on envelope completion' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
