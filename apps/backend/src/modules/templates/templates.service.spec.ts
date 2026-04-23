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
    headerConfig: null,
    footerConfig: null,
    layoutConfig: null,
    isPublished: false,
    fields: [],
    components: [],
    mergeFields: [],
    createdAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      template: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        findFirstOrThrow: jest.fn(),
        update: jest.fn(),
      },
      templateVersion: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findFirstOrThrow: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      templateField: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      templateComponent: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      templateMergeField: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [TemplatesService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<TemplatesService>(TemplatesService);
  });

  describe('create', () => {
    it('should create a template with initial version', async () => {
      prisma.template.create.mockResolvedValue(mockTemplate);
      prisma.templateVersion.create.mockResolvedValue(mockVersion);
      prisma.templateVersion.findFirstOrThrow.mockResolvedValue(mockVersion);
      prisma.template.findFirstOrThrow.mockResolvedValue(mockTemplate);

      const result = await service.create(tenantId, userId, {
        name: 'Test Template',
        documentAssetId: 'asset-1',
      });

      expect(result).toEqual(mockTemplate);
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

    it('should create a builder template without documentAssetId', async () => {
      prisma.template.create.mockResolvedValue(mockTemplate);
      prisma.templateVersion.create.mockResolvedValue(mockVersion);
      prisma.templateVersion.findFirstOrThrow.mockResolvedValue(mockVersion);
      prisma.template.findFirstOrThrow.mockResolvedValue(mockTemplate);

      const result = await service.create(tenantId, userId, {
        name: 'Scratch Template',
        renderingMode: 'BUILDER',
        builderHtml: '<p>Hello</p>',
      });

      expect(result).toEqual(mockTemplate);
      expect(prisma.template.create).toHaveBeenCalled();
    });

    it('should create an imported editable document with builderHtml and sourceFormat', async () => {
      prisma.template.create.mockResolvedValue(mockTemplate);
      prisma.templateVersion.create.mockResolvedValue(mockVersion);
      prisma.templateVersion.findFirstOrThrow.mockResolvedValue(mockVersion);
      prisma.template.findFirstOrThrow.mockResolvedValue(mockTemplate);

      const result = await service.create(tenantId, userId, {
        name: 'Imported DOCX Template',
        documentAssetId: 'asset-1',
        renderingMode: 'BUILDER',
        builderHtml: '<h1>Converted</h1>',
        sourceFormat: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

      expect(result).toEqual(mockTemplate);
      expect(prisma.template.create).toHaveBeenCalled();
    });

    it('should reject PDF_OVERLAY mode without documentAssetId', async () => {
      await expect(
        service.create(tenantId, userId, {
          name: 'Missing Asset',
          renderingMode: 'PDF_OVERLAY',
        }),
      ).rejects.toThrow(BadRequestException);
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

      await expect(service.findById(tenantId, 'non-existent')).rejects.toThrow(NotFoundException);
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

      await expect(service.publish(tenantId, 'non-existent', {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('addFieldsToVersion', () => {
    it('should add fields to template version', async () => {
      prisma.template.findFirst.mockResolvedValue(mockTemplate);
      prisma.templateVersion.findFirst.mockResolvedValue(mockVersion);
      prisma.templateField.createMany.mockResolvedValue({ count: 1 });
      prisma.templateField.deleteMany.mockResolvedValue({ count: 0 });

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

      expect(prisma.templateField.deleteMany).toHaveBeenCalled();
      expect(prisma.templateField.createMany).toHaveBeenCalled();
      expect(prisma.auditEvent.create).toHaveBeenCalled();
    });
  });

  describe('updateVersionConfig', () => {
    it('should replace components and merge fields for a template version', async () => {
      prisma.template.findFirst.mockResolvedValue(mockTemplate);
      prisma.templateVersion.findFirst.mockResolvedValue(mockVersion);
      prisma.templateVersion.update.mockResolvedValue(mockVersion);
      prisma.templateComponent.deleteMany.mockResolvedValue({ count: 0 });
      prisma.templateComponent.createMany.mockResolvedValue({ count: 1 });
      prisma.templateMergeField.deleteMany.mockResolvedValue({ count: 0 });
      prisma.templateMergeField.createMany.mockResolvedValue({ count: 1 });

      await service.updateVersionConfig(tenantId, 'template-1', 'version-1', {
        headerConfig: { enabled: true, text: 'Header' },
        components: [
          {
            name: 'Header Block',
            componentType: 'HEADER' as any,
            orderIndex: 0,
            config: { text: 'Header' },
          },
        ],
        mergeFields: [
          {
            key: 'tenant.name',
            label: 'Tenant Name',
            scope: 'TENANT' as any,
            sampleValue: 'Authentisign',
          },
        ],
      });

      expect(prisma.templateVersion.update).toHaveBeenCalled();
      expect(prisma.templateComponent.deleteMany).toHaveBeenCalled();
      expect(prisma.templateComponent.createMany).toHaveBeenCalled();
      expect(prisma.templateMergeField.deleteMany).toHaveBeenCalled();
      expect(prisma.templateMergeField.createMany).toHaveBeenCalled();
      expect(prisma.auditEvent.create).toHaveBeenCalled();
    });
  });
});
