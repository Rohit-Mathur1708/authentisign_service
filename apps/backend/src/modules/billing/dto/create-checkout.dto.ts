import { IsString, IsOptional, IsUrl } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCheckoutDto {
  @ApiProperty({
    example: 'starter',
    description: 'Plan to subscribe to: starter, professional, enterprise',
  })
  @IsString()
  plan!: string;

  @ApiPropertyOptional({
    example: 'http://localhost:5173/billing?success=true',
    description: 'URL to redirect after successful payment',
  })
  @IsOptional()
  @IsString()
  successUrl?: string;

  @ApiPropertyOptional({
    example: 'http://localhost:5173/billing?cancelled=true',
    description: 'URL to redirect if payment is cancelled',
  })
  @IsOptional()
  @IsString()
  cancelUrl?: string;
}
