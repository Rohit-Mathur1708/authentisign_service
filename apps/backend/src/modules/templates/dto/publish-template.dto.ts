import { IsString, IsOptional, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class PublishTemplateDto {
  @ApiPropertyOptional({ example: 'Initial release' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  changeNote?: string;
}
