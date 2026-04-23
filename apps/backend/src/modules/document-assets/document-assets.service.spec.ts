import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, NotFoundException } from '@nestjs/common';
import { DocumentAssetsService } from './document-assets.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { SigningTokenService } from '../signing/signing-token.service';

describe('DocumentAssetsService', () => {
  let service: DocumentAssetsService;
  let prisma: any;
  let storage: any;
  let signingTokenService: any;

  beforeEach(async () => {
    prisma = {
      documentAsset: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
      },
      envelopeRecipient: {
        findUnique: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
    };

    storage = {
      saveFile: jest.fn(),
      getFile: jest.fn(),
    };

    signingTokenService = {
      resolveRecipientFromPublicToken: jest.fn(),
      validateRecipientState: jest.fn((recipient: any) => recipient),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentAssetsService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: storage },
        { provide: SigningTokenService, useValue: signingTokenService },
      ],
    }).compile();

    service = module.get<DocumentAssetsService>(DocumentAssetsService);
  });

  describe('downloadBySignerToken', () => {
    const assetId = 'asset-1';
    const token = 'emb_validtoken123';

    it('should return buffer and asset when token is valid and asset is accessible', async () => {
      signingTokenService.resolveRecipientFromPublicToken.mockResolvedValue({
        id: 'rec-1',
        accessToken: token,
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        envelope: {
          documents: [{ sourceAssetId: assetId }, { sourceAssetId: 'asset-2' }],
        },
      });

      const mockAsset = {
        id: assetId,
        storagePath: 'tenant-1/documents/test.pdf',
        originalFileName: 'test.pdf',
        mimeType: 'application/pdf',
      };
      prisma.documentAsset.findUnique.mockResolvedValue(mockAsset);

      const mockBuffer = Buffer.from('pdf content');
      storage.getFile.mockResolvedValue(mockBuffer);

      const result = await service.downloadBySignerToken(assetId, token);

      expect(result.buffer).toBe(mockBuffer);
      expect(result.asset).toBe(mockAsset);
      expect(signingTokenService.resolveRecipientFromPublicToken).toHaveBeenCalledWith(token, {
        include: {
          envelope: {
            include: {
              documents: { select: { sourceAssetId: true } },
            },
          },
        },
      });
    });

    it('should reject when no token provided', async () => {
      await expect(service.downloadBySignerToken(assetId, '')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should reject when token is not found', async () => {
      signingTokenService.resolveRecipientFromPublicToken.mockRejectedValue(
        new UnauthorizedException('Invalid signer token'),
      );

      await expect(service.downloadBySignerToken(assetId, token)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should reject when token has expired', async () => {
      signingTokenService.resolveRecipientFromPublicToken.mockResolvedValue({
        id: 'rec-1',
        accessToken: token,
        tokenExpiresAt: new Date(Date.now() - 60 * 1000), // expired
        envelope: {
          documents: [{ sourceAssetId: assetId }],
        },
      });
      signingTokenService.validateRecipientState.mockImplementationOnce(() => {
        throw new UnauthorizedException('Signer session has expired');
      });

      await expect(service.downloadBySignerToken(assetId, token)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should reject when asset is not in envelope documents', async () => {
      signingTokenService.resolveRecipientFromPublicToken.mockResolvedValue({
        id: 'rec-1',
        accessToken: token,
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        envelope: {
          documents: [{ sourceAssetId: 'other-asset' }],
        },
      });

      await expect(service.downloadBySignerToken(assetId, token)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should reject when asset is not found in database', async () => {
      signingTokenService.resolveRecipientFromPublicToken.mockResolvedValue({
        id: 'rec-1',
        accessToken: token,
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        envelope: {
          documents: [{ sourceAssetId: assetId }],
        },
      });
      prisma.documentAsset.findUnique.mockResolvedValue(null);

      await expect(service.downloadBySignerToken(assetId, token)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should allow short-lived exchange tokens via the shared token service', async () => {
      signingTokenService.resolveRecipientFromPublicToken.mockResolvedValue({
        id: 'rec-1',
        accessToken: 'live-access-token',
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        envelope: {
          documents: [{ sourceAssetId: assetId }],
        },
      });

      prisma.documentAsset.findUnique.mockResolvedValue({
        id: assetId,
        storagePath: 'tenant-1/documents/test.pdf',
        originalFileName: 'test.pdf',
        mimeType: 'application/pdf',
      });
      storage.getFile.mockResolvedValue(Buffer.from('pdf content'));

      await expect(service.downloadBySignerToken(assetId, 'exchange-token')).resolves.toEqual(
        expect.objectContaining({
          asset: expect.objectContaining({ id: assetId }),
        }),
      );
    });
  });
});
