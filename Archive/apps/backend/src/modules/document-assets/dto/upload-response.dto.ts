import { ApiProperty } from '@nestjs/swagger';

export class UploadResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  tenantId!: string;

  @ApiProperty()
  originalFileName!: string;

  @ApiProperty()
  storagePath!: string;

  @ApiProperty()
  mimeType!: string;

  @ApiProperty()
  fileSize!: number;

  @ApiProperty()
  checksum!: string;

  @ApiProperty()
  pageCount!: number;

  @ApiProperty()
  pageMeta!: any;

  @ApiProperty()
  createdAt!: Date;
}
