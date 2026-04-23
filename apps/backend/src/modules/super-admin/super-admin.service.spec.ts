import { Test, TestingModule } from '@nestjs/testing';
import { SuperAdminService } from './super-admin.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SuperAdminService', () => {
  let service: SuperAdminService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      tenant: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      user: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
      template: {
        count: jest.fn(),
      },
      envelope: {
        count: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [SuperAdminService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<SuperAdminService>(SuperAdminService);
  });

  describe('listTenants', () => {
    it('should return all tenants', async () => {
      const tenants = [
        { id: 't1', name: 'Tenant 1', slug: 'tenant-1', status: 'ACTIVE' },
        { id: 't2', name: 'Tenant 2', slug: 'tenant-2', status: 'SUSPENDED' },
      ];
      prisma.tenant.findMany.mockResolvedValue(tenants);
      prisma.tenant.count.mockResolvedValue(2);

      const result = await service.listTenants({});
      expect(result.data).toHaveLength(2);
      expect(prisma.tenant.findMany).toHaveBeenCalled();
    });
  });

  describe('suspendTenant', () => {
    it('should suspend a tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', deletedAt: null });
      prisma.tenant.update.mockResolvedValue({ id: 't1' });
      prisma.auditEvent.create.mockResolvedValue({});

      const result = await service.suspendTenant('t1', 'admin-1');
      expect(result).toEqual({ message: 'Tenant suspended', tenantId: 't1' });
      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { deletedAt: expect.any(Date) },
      });
    });
  });

  describe('activateTenant', () => {
    it('should activate a tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', deletedAt: new Date() });
      prisma.tenant.update.mockResolvedValue({ id: 't1' });
      prisma.auditEvent.create.mockResolvedValue({});

      const result = await service.activateTenant('t1', 'admin-1');
      expect(result).toEqual({ message: 'Tenant activated', tenantId: 't1' });
      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { deletedAt: null },
      });
    });
  });

  describe('getSystemStats', () => {
    it('should return system-wide counts', async () => {
      prisma.tenant.count.mockResolvedValue(5);
      prisma.user.count.mockResolvedValue(50);
      prisma.template.count.mockResolvedValue(20);
      prisma.envelope.count.mockResolvedValue(100);

      const result = await service.getSystemStats();
      expect(result).toEqual({
        tenants: 5,
        users: 50,
        templates: 20,
        envelopes: 100,
      });
    });
  });
});
