import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email: dto.email.toLowerCase(),
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
        },
      });

      // Create a default tenant for the user
      const tenant = await tx.tenant.create({
        data: {
          name: `${dto.firstName}'s Organization`,
          slug: `org-${newUser.id.substring(0, 8)}`,
          branding: {
            create: {},
          },
        },
      });

      // Create default admin role
      const adminRole = await tx.role.create({
        data: {
          tenantId: tenant.id,
          name: 'Admin',
          description: 'Full access administrator',
          isSystem: true,
        },
      });

      // Create membership
      await tx.userTenantMembership.create({
        data: {
          userId: newUser.id,
          tenantId: tenant.id,
          roleId: adminRole.id,
          isDefault: true,
        },
      });

      // Audit event
      await tx.auditEvent.create({
        data: {
          tenantId: tenant.id,
          userId: newUser.id,
          action: AuditAction.USER_CREATED,
          resourceType: 'user',
          resourceId: newUser.id,
        },
      });

      return { ...newUser, tenantId: tenant.id, role: adminRole.name };
    });

    const tokens = await this.generateTokens(user.id, user.email, user.tenantId, user.role);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        tenantId: user.tenantId,
        role: user.role,
        permissions: [],
      },
      tokens,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: {
        memberships: {
          where: { isDefault: true },
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
      },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    const membership = user.memberships[0];
    if (!membership) {
      throw new UnauthorizedException('No active membership found');
    }

    const permissions = membership.role.permissions.map((rp) => rp.permission.code);

    // Audit login
    await this.prisma.auditEvent.create({
      data: {
        tenantId: membership.tenantId,
        userId: user.id,
        action: AuditAction.USER_LOGIN,
        resourceType: 'user',
        resourceId: user.id,
      },
    });

    const tokens = await this.generateTokens(
      user.id,
      user.email,
      membership.tenantId,
      membership.role.name,
      permissions,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        tenantId: membership.tenantId,
        role: membership.role.name,
        permissions,
      },
      tokens,
    };
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
          memberships: {
            where: { tenantId: payload.tenantId },
            include: { role: { include: { permissions: { include: { permission: true } } } } },
          },
        },
      });

      if (!user || user.status !== 'ACTIVE') {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const membership = user.memberships[0];
      if (!membership) {
        throw new UnauthorizedException('Membership not found');
      }

      const permissions = membership.role.permissions.map((rp) => rp.permission.code);

      const tokens = await this.generateTokens(
        user.id,
        user.email,
        membership.tenantId,
        membership.role.name,
        permissions,
      );

      return tokens;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async switchTenant(userId: string, tenantId: string) {
    const membership = await this.prisma.userTenantMembership.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });

    if (!membership) {
      throw new UnauthorizedException('No membership in this tenant');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');

    const permissions = membership.role.permissions.map((rp) => rp.permission.code);

    return this.generateTokens(user.id, user.email, tenantId, membership.role.name, permissions);
  }

  private async generateTokens(
    userId: string,
    email: string,
    tenantId: string,
    role: string,
    permissions: string[] = [],
  ) {
    const payload = { sub: userId, email, tenantId, role, permissions };

    const jwtExpiration = this.config.get<string>('JWT_EXPIRATION', '15m');

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, { expiresIn: jwtExpiration }),
      this.jwtService.signAsync(payload, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRATION', '7d'),
      }),
    ]);

    // Parse expiration to seconds for frontend token refresh scheduling
    const expiresIn = this.parseExpirationToSeconds(jwtExpiration);

    return { accessToken, refreshToken, expiresIn };
  }

  private parseExpirationToSeconds(exp: string): number {
    const match = exp.match(/^(\d+)(s|m|h|d)$/);
    if (!match) return 900; // default 15m
    const value = parseInt(match[1], 10);
    const unit = match[2];
    switch (unit) {
      case 's': return value;
      case 'm': return value * 60;
      case 'h': return value * 3600;
      case 'd': return value * 86400;
      default: return 900;
    }
  }
}
