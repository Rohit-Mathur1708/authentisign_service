import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EnrollMfaDto {
  @ApiProperty({ enum: ['TOTP', 'EMAIL'], default: 'TOTP' })
  @IsEnum(['TOTP', 'EMAIL'])
  method!: 'TOTP' | 'EMAIL';
}

export class VerifyMfaDto {
  @ApiProperty({ description: '6-digit TOTP code or email code' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'MFA enrollment ID' })
  @IsString()
  enrollmentId!: string;
}

export class ValidateMfaLoginDto {
  @ApiProperty({ description: '6-digit MFA code' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'MFA challenge token from login response' })
  @IsString()
  mfaChallengeToken!: string;
}
