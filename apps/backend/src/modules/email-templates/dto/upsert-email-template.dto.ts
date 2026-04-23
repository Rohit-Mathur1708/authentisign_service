import { IsString, IsOptional, IsBoolean, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpsertEmailTemplateDto {
  @ApiProperty({ description: 'Email category', example: 'envelope_sent' })
  @IsString()
  category!: string;

  @ApiProperty({ example: 'Please review and sign: {{subject}}' })
  @IsString()
  subject!: string;

  @ApiProperty({ description: 'HTML body with Handlebars-style placeholders' })
  @IsString()
  bodyHtml!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  bodyText?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
