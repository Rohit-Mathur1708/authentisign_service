import { Test, TestingModule } from '@nestjs/testing';
import { EnvelopesService } from './envelopes.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('EnvelopesService', () => {
  let service: EnvelopesService;
  let prisma: any;

  const tenantId = 'tenant-1';
  const userId = 'user-1';

  const mockEnvelope = {
    id: 'envelope-1',
    tenantId,
    subject: 'Please sign this NDA',
    status: 'DRAFT',
    createdById: userId,
    recipients: [],
    documents: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      envelope: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      envelopeRecipient: {
        createMany: jest.fn(),
        findMany: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      envelopeDocument: {
        createMany: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      notificationLog: {
        create: jest.fn(),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnvelopesService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: { signAsync: jest.fn().mockResolvedValue('mock-token') } },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const config: Record<string, string> = {
                SIGNER_TOKEN_SECRET: 'test-secret',
                SIGNER_TOKEN_EXPIRATION: '72h',
              };
              return config[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get<EnvelopesService>(EnvelopesService);
  });

  describe('create', () => {
    it('should create an envelope with recipients', async () => {
      prisma.envelope.create.mockResolvedValue(mockEnvelope);
      prisma.envelopeRecipient.createMany.mockResolvedValue({ count: 1 });
      prisma.envelope.findFirst.mockResolvedValue(mockEnvelope);

      const result = await service.create(tenantId, userId, {
        subject: 'Test NDA',
        recipients: [
          { email: 'signer@example.com', name: 'John', recipientRole: 'signer_1' },
        ],
      });

      expect(prisma.envelope.create).toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return paginated envelopes for tenant', async () => {
      prisma.envelope.findMany.mockResolvedValue([mockEnvelope]);
      prisma.envelope.count.mockResolvedValue(1);

      const result = await service.findAll(tenantId, { page: 1, limit: 20 });

      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('meta');
      expect(prisma.envelope.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId }),
        }),
      );
    });
  });

  describe('findById', () => {
    it('should throw NotFoundException if not found', async () => {
      prisma.envelope.findFirst.mockResolvedValue(null);

      await expect(service.findById(tenantId, 'non-existent'))
        .rejects.toThrow(NotFoundException);
    });
  });

  describe('send', () => {
    it('should throw BadRequestException if envelope is not in DRAFT status', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'SENT',
        recipients: [],
      });

      await expect(service.send(tenantId, 'envelope-1'))
        .rejects.toThrow(BadRequestException);
    });

    it('should send envelope and update status', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'DRAFT',
        recipients: [{ id: 'r1', email: 'test@test.com', routingOrder: 1 }],
      });
      prisma.envelope.update.mockResolvedValue({ ...mockEnvelope, status: 'SENT' });
      prisma.envelopeRecipient.updateMany.mockResolvedValue({ count: 1 });
      prisma.auditEvent.create.mockResolvedValue({});

      const result = await service.send(tenantId, 'envelope-1');
      expect(prisma.envelope.update).toHaveBeenCalled();
    });
  });

  describe('void', () => {
    it('should void an active envelope', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'SENT',
      });
      prisma.envelope.update.mockResolvedValue({ ...mockEnvelope, status: 'VOIDED' });
      prisma.auditEvent.create.mockResolvedValue({});

      await service.void(tenantId, 'envelope-1', { reason: 'No longer needed' });
      expect(prisma.envelope.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'VOIDED' }),
        }),
      );
    });
  });
});
