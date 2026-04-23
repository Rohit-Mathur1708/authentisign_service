import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { SigningService } from './signing.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SigningTokenService } from './signing-token.service';

describe('SigningService', () => {
  let service: SigningService;
  let prisma: any;
  let signingTokenService: any;

  beforeEach(async () => {
    prisma = {
      envelopeRecipient: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      signingSession: {
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      envelope: {
        update: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
      fieldValue: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      signatureArtifact: {
        create: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(async (callback: any) => callback(prisma)),
    };

    signingTokenService = {
      issueExchangeToken: jest.fn().mockResolvedValue('exchange-token'),
      resolveRecipientFromPublicToken: jest.fn(),
      validateRecipientState: jest.fn((recipient: any) => recipient),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SigningService,
        { provide: PrismaService, useValue: prisma },
        { provide: SigningTokenService, useValue: signingTokenService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback?: string) => {
              if (key === 'APP_WEB_URL') return 'https://authentisign.example.com';
              return fallback;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<SigningService>(SigningService);
  });

  describe('resolveRedirect', () => {
    it('returns hosted signing metadata for a valid redirect token', async () => {
      prisma.envelopeRecipient.findFirst.mockResolvedValue({
        id: 'recipient-1',
        email: 'signer@example.com',
        name: 'Signer',
        recipientRole: 'signer_1',
        recipientType: 'SIGNER',
        status: 'SENT',
        accessToken: 'signer-token',
        redirectTokenExpiresAt: new Date(Date.now() + 60_000),
        envelope: {
          id: 'envelope-1',
          tenantId: 'tenant-1',
          subject: 'Please sign',
          status: 'SENT',
          tenant: {
            id: 'tenant-1',
            name: 'Acme',
            publicAppBaseUrl: 'https://app.acme.com',
            signingRedirectBaseUrl: 'https://sign.acme.com',
            allowedSigningRedirectOrigin: 'https://sign.acme.com',
            defaultSigningPathTemplate: '/esign/{redirectToken}',
          },
        },
      });

      const result = await service.resolveRedirect('redir_token');

      expect(signingTokenService.issueExchangeToken).toHaveBeenCalledWith(
        'recipient-1',
        'signer-token',
      );
      expect(result.cleanSigningUrl).toBe(
        'https://authentisign.example.com/sign/session/exchange-token',
      );
      expect(result.hostedSigningUrl).toBe(
        'https://authentisign.example.com/sign/session/exchange-token',
      );
      expect(result.recipient.id).toBe('recipient-1');
      expect(prisma.auditEvent.create).toHaveBeenCalled();
    });

    it('rejects an invalid redirect token', async () => {
      prisma.envelopeRecipient.findFirst.mockResolvedValue(null);

      await expect(service.resolveRedirect('bad-token')).rejects.toThrow(UnauthorizedException);
    });

    it('rejects an expired redirect token', async () => {
      prisma.envelopeRecipient.findFirst.mockResolvedValue({
        id: 'recipient-1',
        accessToken: 'signer-token',
        redirectTokenExpiresAt: new Date(Date.now() - 60_000),
        envelope: {
          id: 'envelope-1',
          tenantId: 'tenant-1',
          subject: 'Please sign',
          status: 'SENT',
          tenant: {
            id: 'tenant-1',
            name: 'Acme',
            publicAppBaseUrl: null,
            signingRedirectBaseUrl: null,
            allowedSigningRedirectOrigin: null,
            defaultSigningPathTemplate: null,
          },
        },
      });

      await expect(service.resolveRedirect('redir_token')).rejects.toThrow(UnauthorizedException);
    });
  });
});
