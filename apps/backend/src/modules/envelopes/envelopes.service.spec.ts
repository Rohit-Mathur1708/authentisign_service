import { Test, TestingModule } from '@nestjs/testing';
import { EnvelopesService } from './envelopes.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from '../notifications/notifications.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('EnvelopesService', () => {
  let service: EnvelopesService;
  let prisma: any;
  let notificationsService: {
    sendEnvelopeSentNotification: jest.Mock;
    sendReminder: jest.Mock;
  };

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
      tenant: {
        findFirst: jest.fn(),
      },
      envelope: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        findFirstOrThrow: jest.fn(),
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

    notificationsService = {
      sendEnvelopeSentNotification: jest.fn().mockResolvedValue({}),
      sendReminder: jest.fn().mockResolvedValue({}),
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
                APP_WEB_URL: 'http://localhost:5173',
              };
              return config[key];
            }),
          },
        },
        { provide: NotificationsService, useValue: notificationsService },
      ],
    }).compile();

    service = module.get<EnvelopesService>(EnvelopesService);
  });

  describe('create', () => {
    it('should create an envelope with recipients', async () => {
      prisma.envelope.create.mockResolvedValue(mockEnvelope);
      prisma.envelopeRecipient.createMany.mockResolvedValue({ count: 1 });
      prisma.envelope.findFirstOrThrow.mockResolvedValue(mockEnvelope);

      const result = await service.create(tenantId, userId, {
        subject: 'Test NDA',
        recipients: [{ email: 'signer@example.com', name: 'John', recipientRole: 'signer_1' }],
      });

      expect(result).toEqual(mockEnvelope);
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

      await expect(service.findById(tenantId, 'non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('send', () => {
    it('should throw BadRequestException if envelope is not in DRAFT status', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'SENT',
        recipients: [],
      });

      await expect(service.send(tenantId, 'envelope-1')).rejects.toThrow(BadRequestException);
    });

    it('should send envelope and update status', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'DRAFT',
        recipients: [
          {
            id: 'r1',
            email: 'test@test.com',
            routingOrder: 1,
            recipientRole: 'signer_1',
            recipientType: 'SIGNER',
          },
        ],
        signingRedirectPath: '/sign/{redirectToken}',
      });
      prisma.tenant.findFirst.mockResolvedValue({
        id: tenantId,
        name: 'Test Org',
        publicAppBaseUrl: 'https://portal.test.com',
        signingRedirectBaseUrl: 'https://portal.test.com',
        allowedSigningRedirectOrigin: 'https://portal.test.com',
        defaultSigningPathTemplate: '/sign/{redirectToken}',
      });
      prisma.envelope.update.mockResolvedValue({
        ...mockEnvelope,
        status: 'SENT',
        recipients: [
          {
            id: 'r1',
            email: 'test@test.com',
            routingOrder: 1,
            recipientRole: 'signer_1',
            recipientType: 'SIGNER',
            accessToken: 'access123',
            redirectToken: 'redir123',
          },
        ],
      });
      prisma.auditEvent.create.mockResolvedValue({});

      await service.send(tenantId, 'envelope-1');
      expect(prisma.envelope.update).toHaveBeenCalled();
      expect(notificationsService.sendEnvelopeSentNotification).toHaveBeenCalledWith(
        tenantId,
        'test@test.com',
        mockEnvelope.subject,
        'https://portal.test.com/sign/redir123',
        'Review and Sign',
        expect.objectContaining({ redirectMode: 'tenant-domain' }),
      );
    });

    it('should fall back to hosted signing link when tenant redirect is not configured', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'DRAFT',
        recipients: [
          {
            id: 'r1',
            email: 'test@test.com',
            routingOrder: 1,
            recipientRole: 'signer_1',
            recipientType: 'SIGNER',
          },
        ],
        signingRedirectPath: null,
      });
      prisma.tenant.findFirst.mockResolvedValue({
        id: tenantId,
        name: 'Test Org',
        publicAppBaseUrl: null,
        signingRedirectBaseUrl: null,
        allowedSigningRedirectOrigin: null,
        defaultSigningPathTemplate: null,
      });
      prisma.envelope.update.mockResolvedValue({
        ...mockEnvelope,
        status: 'SENT',
        recipients: [
          {
            id: 'r1',
            email: 'test@test.com',
            routingOrder: 1,
            recipientRole: 'signer_1',
            recipientType: 'SIGNER',
            accessToken: 'access123',
            redirectToken: 'redir123',
          },
        ],
      });
      prisma.auditEvent.create.mockResolvedValue({});

      await service.send(tenantId, 'envelope-1');

      expect(notificationsService.sendEnvelopeSentNotification).toHaveBeenCalledWith(
        tenantId,
        'test@test.com',
        mockEnvelope.subject,
        'http://localhost:5173/sign/redir123',
        'Review and Sign',
        expect.objectContaining({ redirectMode: 'hosted-default' }),
      );
    });
  });

  describe('remind', () => {
    it('should reuse the redirect-link rules for reminder emails', async () => {
      prisma.envelope.findFirst.mockResolvedValue({
        ...mockEnvelope,
        status: 'SENT',
        signingRedirectPath: '/sign/{redirectToken}',
        recipients: [
          {
            id: 'r1',
            email: 'test@test.com',
            routingOrder: 1,
            recipientRole: 'signer_1',
            recipientType: 'SIGNER',
            status: 'SENT',
            accessToken: 'access123',
            redirectToken: 'redir123',
          },
        ],
      });
      prisma.tenant.findFirst.mockResolvedValue({
        publicAppBaseUrl: 'https://portal.test.com',
        signingRedirectBaseUrl: 'https://portal.test.com',
        allowedSigningRedirectOrigin: 'https://portal.test.com',
        defaultSigningPathTemplate: '/sign/{redirectToken}',
      });

      const result = await service.remind(tenantId, 'envelope-1');

      expect(result.recipientCount).toBe(1);
      expect(notificationsService.sendReminder).toHaveBeenCalledWith(
        tenantId,
        'test@test.com',
        mockEnvelope.subject,
        'https://portal.test.com/sign/redir123',
        'Open Signing Link',
        expect.objectContaining({ actionUrl: 'https://portal.test.com/sign/redir123' }),
      );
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
