import { Test, TestingModule } from '@nestjs/testing';
import { TemplatesService } from './templates.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('TemplatesService', () => {
  let service: TemplatesService;
  let prisma: any;

  const tenantId = 'tenant-1';
  const userId = 'user-1';

  const mockTemplate = {
    id: 'template-1',
    tenantId,
    name: 'Test Template',
    description: 'A test template',
    status: 'DRAFT',
    createdById: userId,
    createdAt: new Date(),
    updatedAt: new Date(),
    versions: [],
  };

  const mockVersion = {
    id: 'version-1',
    templateId: 'template-1',
    version: 1,
    documentAssetId: 'asset-1',
    renderingMode: 'PDF_OVERLAY',
    isPublished: false,
    fields: [],
    createdAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      template: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      templateVersion: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      templateField: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TemplatesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<TemplatesService>(TemplatesService);
  });

  describe('create', () => {
    it('should create a template with initial version', async () => {
      prisma.template.create.mockResolvedValue(mockTemplate);
      prisma.templateVersion.create.mockResolvedValue(mockVersion);
      prisma.template.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.create(tenantId, userId, {
        name: 'Test Template',
        documentAssetId: 'asset-1',
      });

      expect(prisma.template.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId,
            name: 'Test Template',
            createdById: userId,
          }),
        }),
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated templates for tenant', async () => {
      prisma.template.findMany.mockResolvedValue([mockTemplate]);
      prisma.template.count.mockResolvedValue(1);

      const result = await service.findAll(tenantId, { page: 1, limit: 20 });

      expect(prisma.template.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId }),
        }),
      );
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('meta');
    });
  });

  describe('findById', () => {
    it('should throw NotFoundException if template not found', async () => {
      prisma.template.findFirst.mockResolvedValue(null);

      await expect(service.findById(tenantId, 'non-existent'))
        .rejects.toThrow(NotFoundException);
    });

    it('should return template when found with tenant match', async () => {
      prisma.template.findFirst.mockResolvedValue(mockTemplate);

      const result = await service.findById(tenantId, 'template-1');
      expect(result).toEqual(mockTemplate);
    });
  });

  describe('publish', () => {
    it('should throw if template not found', async () => {
      prisma.template.findFirst.mockResolvedValue(null);

      await expect(service.publish(tenantId, 'non-existent', {}))
        .rejects.toThrow(NotFoundException);
    });
  });

  describe('addFieldsToVersion', () => {
    it('should add fields to template version', async () => {
      prisma.template.findFirst.mockResolvedValue(mockTemplate);
      prisma.templateVersion.findFirst.mockResolvedValue(mockVersion);
      prisma.templateField.createMany.mockResolvedValue({ count: 1 });

      const fields = [
        {
          pageNumber: 1,
          fieldType: 'SIGNATURE',
          recipientRole: 'signer_1',
          required: true,
          x: 100,
          y: 200,
          width: 200,
          height: 50,
          normalizedX: 0.16,
          normalizedY: 0.26,
          normalizedWidth: 0.33,
          normalizedHeight: 0.065,
        },
      ];

      await service.addFieldsToVersion(tenantId, 'template-1', 'version-1', fields as any);

      expect(prisma.templateField.createMany).toHaveBeenCalled();
    });
  });
});
