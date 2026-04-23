import { IsBoolean, IsInt, IsOptional, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateSecurityPolicyDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  mfaRequired?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  mfaRequiredForAdmin?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(480)
  sessionTimeoutMins?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(128)
  passwordMinLength?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  passwordRequireUppercase?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  passwordRequireLowercase?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  passwordRequireNumber?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  passwordRequireSpecial?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxLoginAttempts?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  lockoutDurationMins?: number;
}
