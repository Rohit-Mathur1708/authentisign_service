import { Test, TestingModule } from '@nestjs/testing';
import { MfaService } from './mfa.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('MfaService', () => {
  let service: MfaService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      mfaEnrollment: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      userTenantMembership: {
        findFirst: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [MfaService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<MfaService>(MfaService);
  });

  describe('getStatus', () => {
    it('should return mfaEnabled false when no enrollment', async () => {
      prisma.user.findUnique.mockResolvedValue({ mfaEnabled: false });
      prisma.mfaEnrollment.findMany.mockResolvedValue([]);

      const result = await service.getStatus('user-1');
      expect(result).toEqual({ mfaEnabled: false, methods: [] });
    });

    it('should return mfaEnabled true with methods when enrollment exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ mfaEnabled: true });
      prisma.mfaEnrollment.findMany.mockResolvedValue([
        { id: 'enroll-1', method: 'TOTP', createdAt: expect.any(Date) },
      ]);

      const result = await service.getStatus('user-1');
      expect(result.mfaEnabled).toBe(true);
      expect(result.methods).toHaveLength(1);
    });
  });

  describe('enroll', () => {
    it('should create enrollment with secret', async () => {
      prisma.mfaEnrollment.create.mockImplementation(({ data }: any) => ({
        id: 'enroll-1',
        ...data,
      }));
      prisma.user.findUnique.mockResolvedValue({ email: 'user@example.com' });

      const result = await service.enroll('user-1', 'TOTP');

      expect(result).toHaveProperty('enrollmentId');
      expect(result).toHaveProperty('secret');
      expect(result).toHaveProperty('otpauthUrl');
      expect((result as any).otpauthUrl).toContain('otpauth://totp/');
    });
  });

  describe('disable', () => {
    it('should delete enrollments and update user', async () => {
      prisma.mfaEnrollment.deleteMany.mockResolvedValue({ count: 1 });
      prisma.user.update.mockResolvedValue({});
      prisma.userTenantMembership.findFirst.mockResolvedValue(null);

      await service.disable('user-1');

      expect(prisma.mfaEnrollment.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { mfaEnabled: false, mfaSecret: null },
      });
    });
  });
});
