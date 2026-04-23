import { IsUUID, IsOptional, IsString, IsUrl } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEmbedSessionDto {
  @ApiProperty({ description: 'Envelope ID to create the embedded session for' })
  @IsUUID()
  envelopeId!: string;

  @ApiProperty({ description: 'Recipient ID within the envelope' })
  @IsUUID()
  recipientId!: string;

  @ApiPropertyOptional({ description: 'Origin URL of the embedding page (for CSP frame-ancestors)' })
  @IsOptional()
  @IsString()
  returnUrl?: string;
}
