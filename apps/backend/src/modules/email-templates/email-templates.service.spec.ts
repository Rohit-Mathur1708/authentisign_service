import { Test, TestingModule } from '@nestjs/testing';
import { EmailTemplatesService } from './email-templates.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('EmailTemplatesService', () => {
  let service: EmailTemplatesService;
  let prisma: any;

  const mockTemplate = {
    id: 'et-1',
    tenantId: 'tenant-1',
    category: 'SIGNING_REQUEST',
    subject: 'Please sign: {{envelopeName}}',
    htmlBody: '<p>Hello {{recipientName}}</p>',
    isDefault: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      emailTemplate: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        upsert: jest.fn(),
        delete: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [EmailTemplatesService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<EmailTemplatesService>(EmailTemplatesService);
  });

  describe('findAll', () => {
    it('should return all email templates for a tenant', async () => {
      prisma.emailTemplate.findMany.mockResolvedValue([mockTemplate]);

      const result = await service.findAll('tenant-1');
      expect(result).toHaveLength(1);
      expect(prisma.emailTemplate.findMany).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-1' },
        orderBy: { category: 'asc' },
      });
    });
  });

  describe('findByCategory', () => {
    it('should return template matching category', async () => {
      prisma.emailTemplate.findUnique.mockResolvedValue(mockTemplate);

      const result = await service.findByCategory('tenant-1', 'SIGNING_REQUEST');
      expect(result).toEqual(mockTemplate);
    });
  });

  describe('upsert', () => {
    it('should upsert a template', async () => {
      prisma.emailTemplate.upsert.mockResolvedValue(mockTemplate);
      prisma.auditEvent.create.mockResolvedValue({});

      const result = await service.upsert('tenant-1', {
        category: 'SIGNING_REQUEST',
        subject: 'Please sign: {{envelopeName}}',
        bodyHtml: '<p>Hello {{recipientName}}</p>',
      });

      expect(result).toEqual(mockTemplate);
    });
  });

  describe('renderTemplate', () => {
    it('should replace placeholders with values', () => {
      const html = '<p>Hello {{name}}, please sign {{document}}</p>';
      const result = service.renderTemplate(html, {
        name: 'John',
        document: 'NDA',
      });
      expect(result).toBe('<p>Hello John, please sign NDA</p>');
    });

    it('should handle missing placeholders gracefully', () => {
      const html = '<p>Hello {{name}}, ref: {{ref}}</p>';
      const result = service.renderTemplate(html, { name: 'Jane' });
      expect(result).toBe('<p>Hello Jane, ref: {{ref}}</p>');
    });
  });
});
