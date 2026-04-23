import { Test, TestingModule } from '@nestjs/testing';
import { TenantsService } from './tenants.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('TenantsService', () => {
  let service: TenantsService;
  let prisma: any;

  const mockTenant = {
    id: 'tenant-1',
    name: 'Test Org',
    slug: 'test-org',
    status: 'ACTIVE',
    createdAt: new Date(),
    updatedAt: new Date(),
    branding: null,
  };

  beforeEach(async () => {
    prisma = {
      tenant: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      tenantBranding: {
        upsert: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<TenantsService>(TenantsService);
  });

  describe('findById', () => {
    it('should return tenant when found', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      const result = await service.findById('tenant-1');
      expect(result).toEqual(mockTenant);
    });

    it('should throw NotFoundException when tenant not found', async () => {
      prisma.tenant.findFirst.mockResolvedValue(null);
      await expect(service.findById('non-existent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update tenant name', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.tenant.update.mockResolvedValue({ ...mockTenant, name: 'Updated Org' });

      const result = await service.update('tenant-1', { name: 'Updated Org' });
      expect(result.name).toBe('Updated Org');
    });
  });

  describe('updateBranding', () => {
    it('should upsert branding', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.tenantBranding.upsert.mockResolvedValue({
        id: 'brand-1',
        tenantId: 'tenant-1',
        primaryColor: '#FF0000',
      });

      const result = await service.updateBranding('tenant-1', { primaryColor: '#FF0000' });
      expect(result.primaryColor).toBe('#FF0000');
    });
  });
});
