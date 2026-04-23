import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('AuditService', () => {
  let service: AuditService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      auditEvent: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  describe('create', () => {
    it('should create an audit event', async () => {
      const event = {
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'USER_LOGIN' as const,
        resourceType: 'user',
        resourceId: 'user-1',
      };

      prisma.auditEvent.create.mockResolvedValue({ id: 'event-1', ...event });

      const result = await service.create(event);
      expect(result).toHaveProperty('id');
      expect(prisma.auditEvent.create).toHaveBeenCalledWith({ data: event });
    });
  });

  describe('findAll', () => {
    it('should return paginated audit events filtered by tenant', async () => {
      prisma.auditEvent.findMany.mockResolvedValue([]);
      prisma.auditEvent.count.mockResolvedValue(0);

      const result = await service.findAll('tenant-1', {});
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('meta');
      expect(prisma.auditEvent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: 'tenant-1' }),
        }),
      );
    });
  });
});
