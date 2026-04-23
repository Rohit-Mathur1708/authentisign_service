import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EmbedController } from './embed.controller';
import { EmbedService } from './embed.service';

describe('EmbedController', () => {
  let controller: EmbedController;
  let service: any;

  beforeEach(async () => {
    service = {
      createSession: jest.fn(),
      getSession: jest.fn(),
      reportEvent: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EmbedController],
      providers: [
        { provide: EmbedService, useValue: service },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn(() => 'http://localhost:5173'),
          },
        },
      ],
    }).compile();

    controller = module.get<EmbedController>(EmbedController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createSession', () => {
    it('should delegate to embed service', async () => {
      const dto = { envelopeId: 'env-1', recipientId: 'rec-1' };
      const expected = {
        token: 'emb_abc123',
        url: 'http://localhost:5173/embed/sign/emb_abc123',
        expiresAt: new Date().toISOString(),
        envelopeId: 'env-1',
        recipientId: 'rec-1',
        recipientName: 'Signer',
        recipientEmail: 'signer@example.com',
      };
      service.createSession!.mockResolvedValue(expected);

      const result = await controller.createSession('tenant-1', dto);
      expect(result).toEqual(expected);
      expect(service.createSession).toHaveBeenCalledWith('tenant-1', dto);
    });
  });

  describe('getSession', () => {
    it('should set CSP headers and return session', async () => {
      const mockRes = {
        setHeader: jest.fn(),
        removeHeader: jest.fn(),
      } as any;

      const expected = { status: 'ready', recipient: {}, envelope: {}, documents: [] };
      service.getSession!.mockResolvedValue(expected as any);

      const result = await controller.getSession('emb_token', mockRes);
      expect(result).toEqual(expected);
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Content-Security-Policy',
        expect.stringContaining('frame-ancestors'),
      );
      expect(mockRes.removeHeader).toHaveBeenCalledWith('X-Frame-Options');
    });
  });

  describe('reportEvent', () => {
    it('should delegate to embed service', async () => {
      service.reportEvent!.mockResolvedValue({ recorded: true });

      const result = await controller.reportEvent('emb_token', {
        event: 'fieldChanged',
        metadata: { fieldId: 'f-1' },
      });
      expect(result).toEqual({ recorded: true });
      expect(service.reportEvent).toHaveBeenCalledWith('emb_token', 'fieldChanged', { fieldId: 'f-1' });
    });
  });
});
