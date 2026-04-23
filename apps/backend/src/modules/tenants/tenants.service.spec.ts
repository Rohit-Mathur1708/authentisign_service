import { Test, TestingModule } from '@nestjs/testing';
import { TenantsService } from './tenants.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('TenantsService', () => {
  let service: TenantsService;
  let prisma: {
    tenant: { findFirst: jest.Mock; update: jest.Mock };
    tenantBranding: { upsert: jest.Mock };
    auditEvent: { create: jest.Mock };
  };

  const mockTenant = {
    id: 'tenant-1',
    name: 'Test Org',
    slug: 'test-org',
    status: 'ACTIVE',
    publicAppBaseUrl: null,
    signingRedirectBaseUrl: null,
    allowedSigningRedirectOrigin: null,
    defaultSigningPathTemplate: null,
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
      auditEvent: {
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [TenantsService, { provide: PrismaService, useValue: prisma }],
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
      expect(prisma.auditEvent.create).toHaveBeenCalled();
    });

    it('should normalize and save signing redirect settings', async () => {
      prisma.tenant.findFirst.mockResolvedValue(mockTenant);
      prisma.tenant.update.mockResolvedValue({
        ...mockTenant,
        signingRedirectBaseUrl: 'https://sign.acme.com',
        allowedSigningRedirectOrigin: 'https://sign.acme.com',
        defaultSigningPathTemplate: '/esign/{redirectToken}',
      });

      const result = await service.update('tenant-1', {
        signingRedirectBaseUrl: 'https://sign.acme.com/',
        allowedSigningRedirectOrigin: 'https://sign.acme.com',
        defaultSigningPathTemplate: '/esign/{redirectToken}',
      });

      expect(result.signingRedirectBaseUrl).toBe('https://sign.acme.com');
      expect(prisma.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            signingRedirectBaseUrl: 'https://sign.acme.com',
            allowedSigningRedirectOrigin: 'https://sign.acme.com',
          }),
        }),
      );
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
      expect(prisma.auditEvent.create).toHaveBeenCalled();
    });
  });
});
