import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EmbedService } from './embed.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException, BadRequestException, UnauthorizedException } from '@nestjs/common';

describe('EmbedService', () => {
  let service: EmbedService;
  let prisma: any;

  const tenantId = 'tenant-1';
  const envelopeId = 'envelope-1';
  const recipientId = 'recipient-1';

  const mockRecipient = {
    id: recipientId,
    envelopeId,
    email: 'signer@example.com',
    name: 'Test Signer',
    recipientRole: 'signer_1',
    recipientType: 'SIGNER',
    status: 'SENT',
    accessToken: null,
    tokenExpiresAt: null,
    viewedAt: null,
    completedAt: null,
    declinedAt: null,
  };

  const mockEnvelope = {
    id: envelopeId,
    tenantId,
    subject: 'Test Envelope',
    message: 'Please sign',
    status: 'SENT',
    recipients: [mockRecipient],
    documents: [
      {
        id: 'doc-1',
        sourceAsset: {
          id: 'asset-1',
          storagePath: 'tenant-1/documents/test.pdf',
          originalFileName: 'test.pdf',
          pageCount: 1,
        },
        templateVersion: {
          fields: [
            {
              id: 'field-1',
              fieldType: 'SIGNATURE',
              label: 'Signature',
              recipientRole: 'signer_1',
              pageNumber: 1,
              normalizedX: 0.2,
              normalizedY: 0.3,
              normalizedWidth: 0.3,
              normalizedHeight: 0.05,
              required: true,
            },
          ],
        },
      },
    ],
  };

  beforeEach(async () => {
    prisma = {
      envelope: {
        findFirst: jest.fn(),
      },
      envelopeRecipient: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmbedService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultVal?: string) => {
              if (key === 'APP_WEB_URL') return 'http://localhost:5173';
              return defaultVal;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<EmbedService>(EmbedService);
  });

  describe('createSession', () => {
    it('should create an embed session with short-lived token', async () => {
      prisma.envelope.findFirst.mockResolvedValue(mockEnvelope);
      prisma.envelopeRecipient.update.mockResolvedValue({});
      prisma.auditEvent.create.mockResolvedValue({});

      const result = await service.createSession(tenantId, {
        envelopeId,
        recipientId,
      });

      expect(result.token).toMatch(/^emb_/);
      expect(result.url).toContain('/embed/sign/emb_');
      expect(result.envelopeId).toBe(envelopeId);
      expect(result.recipientId).toBe(recipientId);
      expect(result.recipientEmail).toBe('signer@example.com');
      expect(new Date(result.expiresAt).getTime()).toBeGreaterThan(Date.now());

      expect(prisma.envelopeRecipient.update).toHaveBeenCalledWith({
        where: { id: recipientId },
        data: expect.objectContaining({
          accessToken: expect.stringMatching(/^emb_/),
          tokenExpiresAt: expect.any(Date),
        }),
      });

      expect(prisma.auditEvent.create).toHaveBeenCalled();
    });

    it('should reject if envelope not found', async () => {
      prisma.envelope.findFirst.mockResolvedValue(null);

      await expect(
        service.createSession(tenantId, { envelopeId: 'bad-id', recipientId }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject if envelope is not in a sendable state', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'COMPLETED',
      });

      await expect(
        service.createSession(tenantId, { envelopeId, recipientId }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if recipient not found in envelope', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        recipients: [],
      });

      await expect(
        service.createSession(tenantId, { envelopeId, recipientId }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should reject if recipient already completed', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        recipients: [{ ...mockRecipient, status: 'COMPLETED' }],
      });

      await expect(
        service.createSession(tenantId, { envelopeId, recipientId }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getSession', () => {
    const embedToken = 'emb_' + 'a'.repeat(64);

    it('should return ready session with documents and fields', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue({
        ...mockRecipient,
        accessToken: embedToken,
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        envelope: mockEnvelope,
      });
      prisma.envelopeRecipient.update.mockResolvedValue({});

      const result = await service.getSession(embedToken) as any;

      expect(result.status).toBe('ready');
      expect(result.recipient.id).toBe(recipientId);
      expect(result.envelope.id).toBe(envelopeId);
      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].fields).toHaveLength(1);
    });

    it('should reject if token does not start with emb_', async () => {
      await expect(
        service.getSession('bad_token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject if token is not found', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue(null);

      await expect(
        service.getSession(embedToken),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject if token has expired', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue({
        ...mockRecipient,
        accessToken: embedToken,
        tokenExpiresAt: new Date(Date.now() - 60 * 1000), // expired
        envelope: mockEnvelope,
      });

      await expect(
        service.getSession(embedToken),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should return voided status if envelope is voided', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue({
        ...mockRecipient,
        accessToken: embedToken,
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        envelope: { ...mockEnvelope, status: 'VOIDED' },
      });

      const result = await service.getSession(embedToken);
      expect(result.status).toBe('voided');
    });

    it('should return completed status if recipient already completed', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue({
        ...mockRecipient,
        status: 'COMPLETED',
        accessToken: embedToken,
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        envelope: mockEnvelope,
      });

      const result = await service.getSession(embedToken);
      expect(result.status).toBe('completed');
    });

    it('should mark recipient as viewed on first access', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue({
        ...mockRecipient,
        accessToken: embedToken,
        tokenExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        viewedAt: null,
        envelope: mockEnvelope,
      });
      prisma.envelopeRecipient.update.mockResolvedValue({});

      await service.getSession(embedToken);

      expect(prisma.envelopeRecipient.update).toHaveBeenCalledWith({
        where: { id: recipientId },
        data: { viewedAt: expect.any(Date) },
      });
    });
  });

  describe('reportEvent', () => {
    const embedToken = 'emb_' + 'b'.repeat(64);

    it('should record an audit event', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue({
        ...mockRecipient,
        accessToken: embedToken,
        envelope: mockEnvelope,
      });
      prisma.auditEvent.create.mockResolvedValue({});

      const result = await service.reportEvent(embedToken, 'fieldChanged', {
        fieldId: 'field-1',
      });

      expect(result.recorded).toBe(true);
      expect(prisma.auditEvent.create).toHaveBeenCalled();
    });

    it('should reject with invalid token', async () => {
      prisma.envelopeRecipient.findUnique.mockResolvedValue(null);

      await expect(
        service.reportEvent(embedToken, 'test'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
