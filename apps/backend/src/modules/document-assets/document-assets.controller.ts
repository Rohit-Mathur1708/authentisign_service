import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Res,
  Headers,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  StreamableFile,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { DocumentAssetsService } from './document-assets.service';
import { DocumentImportService } from '../document-import/document-import.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import {
  CurrentUser,
  CurrentTenantId,
  SignerRoute,
  RequirePermissions,
} from '../../common/decorators';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

@ApiTags('Document Assets')
@ApiBearerAuth()
@Controller('document-assets')
export class DocumentAssetsController {
  constructor(
    private readonly documentAssetsService: DocumentAssetsService,
    private readonly documentImportService: DocumentImportService,
  ) {}

  @Post('upload')
  @RequirePermissions('templates.create')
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
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'List all document assets' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.documentAssetsService.findAll(tenantId, query);
  }

  @Get(':id/download')
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'Download document asset file' })
  async download(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { buffer, asset } = await this.documentAssetsService.download(tenantId, id);
    res.set({
      'Content-Type': asset.mimeType,
      'Content-Disposition': `inline; filename="${asset.originalFileName}"`,
      'Content-Length': buffer.length,
    });
    return new StreamableFile(buffer);
  }

  /**
   * Public PDF content endpoint for embed/signer flows.
   * Validates the signer token from query param before serving the file.
   */
  @Get(':id/content')
  @SignerRoute()
  @ApiOperation({ summary: 'Get document content (public, requires signer/embed token)' })
  async getContent(
    @Param('id') id: string,
    @Query('token') token: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { buffer, asset } = await this.documentAssetsService.downloadBySignerToken(id, token);
    res.set({
      'Content-Type': asset.mimeType,
      'Content-Disposition': `inline; filename="${asset.originalFileName}"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'private, max-age=300',
    });
    return new StreamableFile(buffer);
  }

  @Get(':id')
  @RequirePermissions('templates.read')
  @ApiOperation({ summary: 'Get document asset by ID' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.documentAssetsService.findById(tenantId, id);
  }

  /**
   * Import upload: accepts PDF, DOCX, TXT, RTF, HTML.
   * For PDF: stores as asset (same as regular upload).
   * For non-PDF: converts to HTML and returns { asset, builderHtml, detectedMode }.
   */
  @Post('import')
  @RequirePermissions('templates.create')
  @ApiOperation({ summary: 'Import a document (multi-format)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async importDocument(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @UploadedFile(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: MAX_FILE_SIZE })],
      }),
    )
    file: Express.Multer.File,
  ) {
    // Validate the file type
    this.documentImportService.validateImportFile(file.mimetype, file.originalname);

    if (file.mimetype === 'application/pdf') {
      // PDF: upload as regular asset, route to PDF_OVERLAY mode
      const asset = await this.documentAssetsService.upload(tenantId, user.id, file);
      return {
        asset,
        detectedMode: 'PDF_OVERLAY',
        builderHtml: null,
        sourceFormat: 'application/pdf',
      };
    }

    // Non-PDF: convert to HTML for builder mode
    const builderHtml = await this.documentImportService.convertToHtml(file.buffer, file.mimetype);

    // Still store the original file as an asset for reference
    const asset = await this.documentAssetsService.upload(tenantId, user.id, file);

    return {
      asset,
      detectedMode: 'BUILDER',
      builderHtml,
      sourceFormat: file.mimetype,
    };
  }
}
