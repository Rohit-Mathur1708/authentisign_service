import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { DocumentAssetsService } from './document-assets.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser, CurrentTenantId } from '../../common/decorators';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

@ApiTags('Document Assets')
@ApiBearerAuth()
@Controller('document-assets')
export class DocumentAssetsController {
  constructor(private readonly documentAssetsService: DocumentAssetsService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload a document asset' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_FILE_SIZE }),
          new FileTypeValidator({ fileType: 'application/pdf' }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.documentAssetsService.upload(tenantId, user.id, file);
  }

  @Get()
  @ApiOperation({ summary: 'List all document assets' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.documentAssetsService.findAll(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get document asset by ID' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.documentAssetsService.findById(tenantId, id);
  }
}
