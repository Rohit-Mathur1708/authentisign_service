import { IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VoidEnvelopeDto {
  @ApiProperty({ example: 'Sent to wrong recipient' })
  @IsString()
  @MaxLength(1000)
  reason!: string;
}
