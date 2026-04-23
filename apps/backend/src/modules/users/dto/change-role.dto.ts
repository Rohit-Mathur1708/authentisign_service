import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ChangeRoleDto {
  @ApiProperty({ description: 'New role ID to assign' })
  @IsUUID()
  roleId!: string;
}
