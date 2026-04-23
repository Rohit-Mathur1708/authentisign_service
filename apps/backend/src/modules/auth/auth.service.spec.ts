import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwtService: any;

  const mockUser = {
    id: 'user-1',
    email: 'test@example.com',
    passwordHash: null as string | null,
    firstName: 'Test',
    lastName: 'User',
    status: 'ACTIVE',
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      tenant: {
        create: jest.fn(),
      },
      role: {
        create: jest.fn(),
      },
      userTenantMembership: {
        create: jest.fn(),
      },
      auditEvent: {
        create: jest.fn(),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock-token'),
      verify: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultVal?: string) => {
              const config: Record<string, string> = {
                JWT_SECRET: 'test-secret',
                JWT_REFRESH_SECRET: 'test-refresh-secret',
                JWT_REFRESH_EXPIRATION: '7d',
                JWT_EXPIRATION: '15m',
              };
              return config[key] ?? defaultVal;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('should throw ConflictException if email exists', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.register({
          email: 'test@example.com',
          password: 'Password123!',
          firstName: 'Test',
          lastName: 'User',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should create user with hashed password and default tenant', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        ...mockUser,
        email: 'new@example.com',
        firstName: 'New',
      });
      prisma.tenant.create.mockResolvedValue({ id: 'tenant-1', name: 'Test Org', slug: 'org-1' });
      prisma.role.create.mockResolvedValue({ id: 'role-1', name: 'Admin' });
      prisma.userTenantMembership.create.mockResolvedValue({ id: 'membership-1' });
      prisma.auditEvent.create.mockResolvedValue({ id: 'event-1' });

      const result = await service.register({
        email: 'new@example.com',
        password: 'Password123!',
        firstName: 'New',
        lastName: 'User',
      });

      expect(result).toHaveProperty('tokens');
      expect(result.tokens).toHaveProperty('accessToken');
      expect(result.tokens).toHaveProperty('refreshToken');
      expect(result.tokens).toHaveProperty('expiresIn');
      expect(result.user).toHaveProperty('email', 'new@example.com');
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException for non-existent user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login({ email: 'none@example.com', password: 'pass' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for wrong password', async () => {
      const hashedPass = await bcrypt.hash('correctpass', 12);
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        passwordHash: hashedPass,
        memberships: [{ tenantId: 't1', role: { name: 'Admin', permissions: [] } }],
      });

      await expect(
        service.login({ email: 'test@example.com', password: 'wrongpass' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should return tokens on successful login', async () => {
      const hashedPass = await bcrypt.hash('correctpass', 12);
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        passwordHash: hashedPass,
        memberships: [
          {
            tenantId: 'tenant-1',
            role: { name: 'Admin', permissions: [{ permission: { code: 'all' } }] },
          },
        ],
      });

      const result = await service.login({
        email: 'test@example.com',
        password: 'correctpass',
      });

      expect(result).toHaveProperty('tokens');
      expect(result.tokens).toHaveProperty('accessToken');
      expect(result.tokens).toHaveProperty('refreshToken');
      expect(result.user.email).toBe('test@example.com');
    });
  });

  describe('refreshToken', () => {
    it('should throw UnauthorizedException for invalid token', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });

      await expect(service.refreshToken('bad-token')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('forgotPassword', () => {
    it('should silently succeed even if user not found (prevent enumeration)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.forgotPassword('nonexistent@example.com');
      expect(result).toEqual({ message: 'If that email exists, a reset link has been sent.' });
    });
  });

  describe('resetPassword', () => {
    it('should throw BadRequestException for invalid token', async () => {
      prisma.passwordResetToken = {
        findFirst: jest.fn().mockResolvedValue(null),
      };

      await expect(service.resetPassword('invalid-token', 'NewPass123!')).rejects.toThrow();
    });
  });

  describe('verifyMfaLogin', () => {
    it('should throw UnauthorizedException for invalid challenge token', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });

      await expect(service.verifyMfaLogin('bad-token', '123456')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when token is not an MFA challenge', async () => {
      jwtService.verify.mockReturnValue({ sub: 'user-1', tenantId: 't1' }); // no mfaChallenge

      await expect(service.verifyMfaLogin('non-mfa-token', '123456')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
