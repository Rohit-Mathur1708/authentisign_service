import { IsString, IsOptional, IsUrl, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateBrandingDto {
  @ApiPropertyOptional({ example: 'https://example.com/logo.png' })
  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @ApiPropertyOptional({ example: 'Authentisign by Acme' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  brandName?: string;

  @ApiPropertyOptional({ example: '#2563EB' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  primaryColor?: string;

  @ApiPropertyOptional({ example: '#1E40AF' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  secondaryColor?: string;

  @ApiPropertyOptional({ example: '#0F172A' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  accentColor?: string;

  @ApiPropertyOptional({ example: 'Acme Corp' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  companyName?: string;

  @ApiPropertyOptional({ example: 'Secure documents, faster approvals' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  emailHeader?: string;

  @ApiPropertyOptional({ example: 'https://example.com/banner.png' })
  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  emailBannerUrl?: string;

  @ApiPropertyOptional({ example: 'Sent via Acme Corp' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  emailFooter?: string;

  @ApiPropertyOptional({ example: 'Sign with confidence' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  portalTitle?: string;

  @ApiPropertyOptional({ example: 'Enterprise-ready document workflows for every team.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  portalSubtitle?: string;

  @ApiPropertyOptional({ example: '.brand-shell { border-radius: 24px; }' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  customCss?: string;
}
