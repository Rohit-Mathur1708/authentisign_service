import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PDFDocument } from 'pdf-lib';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { AuditAction } from '@signdoc/shared';
import { SigningTokenService } from '../signing/signing-token.service';

@Injectable()
export class DocumentAssetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly signingTokenService: SigningTokenService,
  ) {}

  async upload(tenantId: string, userId: string, file: Express.Multer.File) {
    const checksum = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Extract actual page count from PDF (skip for non-PDF files)
    let pageCount = 0;
    const pageMeta: any[] = [];
    if (file.mimetype === 'application/pdf') {
      try {
        const pdfDoc = await PDFDocument.load(file.buffer);
        pageCount = pdfDoc.getPageCount();
        for (let i = 0; i < pageCount; i++) {
          const page = pdfDoc.getPage(i);
          const { width, height } = page.getSize();
          pageMeta.push({ page: i + 1, width, height });
        }
      } catch {
        // If not a valid PDF, keep defaults
      }
    }

    const filename = `${Date.now()}-${file.originalname}`;
    const storagePath = `${tenantId}/documents/${filename}`;

    // Save file to storage
    await this.storage.saveFile(tenantId, 'documents', filename, file.buffer);

    const asset = await this.prisma.documentAsset.create({
      data: {
        tenantId,
        originalFileName: file.originalname,
        storagePath,
        mimeType: file.mimetype,
        fileSize: file.size,
        checksum,
        pageCount,
        pageMeta,
        uploadedById: userId,
      },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        action: AuditAction.DOCUMENT_UPLOADED,
        resourceType: 'document_asset',
        resourceId: asset.id,
        userId,
      },
    });

    return asset;
  }

  async findAll(tenantId: string, query: PaginationDto) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      tenantId,
      ...(search && {
        originalFileName: { contains: search, mode: 'insensitive' },
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.documentAsset.findMany({
        where,
        include: {
          uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.documentAsset.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async findById(tenantId: string, assetId: string) {
    const asset = await this.prisma.documentAsset.findFirst({
      where: { id: assetId, tenantId },
      include: {
        uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (!asset) {
      throw new NotFoundException('Document asset not found');
    }

    return asset;
  }

  async download(tenantId: string, assetId: string) {
    const asset = await this.findById(tenantId, assetId);
    const buffer = await this.storage.getFile(asset.storagePath);
    return { buffer, asset };
  }

  /**
   * Public download: validates that the signer/embed token has access to this asset
   * via the envelope→document→sourceAsset chain.
   */
  async downloadBySignerToken(assetId: string, token: string) {
    const recipient = await this.signingTokenService.resolveRecipientFromPublicToken(token, {
      include: {
        envelope: {
          include: {
            documents: { select: { sourceAssetId: true } },
          },
        },
      },
    });

    this.signingTokenService.validateRecipientState(recipient);

    const allowedAssetIds = recipient.envelope.documents.map((d) => d.sourceAssetId);
    if (!allowedAssetIds.includes(assetId)) {
      throw new UnauthorizedException('Access denied to this document');
    }

    const asset = await this.prisma.documentAsset.findUnique({ where: { id: assetId } });
    if (!asset) {
      throw new NotFoundException('Document asset not found');
    }

    const buffer = await this.storage.getFile(asset.storagePath);
    return { buffer, asset };
  }
}
