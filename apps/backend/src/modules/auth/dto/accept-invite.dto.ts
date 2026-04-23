import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class AcceptInviteDto {
  @ApiProperty({ description: 'Invitee email address' })
  @IsEmail()
  email!: string;

  @ApiProperty({ description: 'Tenant ID from the invitation link' })
  @IsString()
  tenantId!: string;

  @ApiProperty({ description: 'Signed invite token from the invitation link' })
  @IsString()
  token!: string;

  @ApiProperty({ description: 'New password for the invited user' })
  @IsString()
  @MinLength(8)
  password!: string;
}