import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationDto, buildPaginationMeta } from '../../common/dto/pagination.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { QuotaService } from '../billing/quota.service';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly quotaService: QuotaService,
  ) {}

  async findAll(tenantId: string, query: PaginationDto) {
    const { page = 1, limit = 20, search, sortBy = 'createdAt', sortOrder = 'desc' } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      deletedAt: null,
      memberships: { some: { tenantId } },
      ...(search && {
        OR: [
          { email: { contains: search, mode: 'insensitive' } },
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          status: true,
          emailVerified: true,
          createdAt: true,
          updatedAt: true,
          memberships: {
            where: { tenantId },
            include: { role: true },
          },
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async findById(tenantId: string, userId: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
        memberships: { some: { tenantId } },
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
        memberships: {
          where: { tenantId },
          include: { role: true },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { memberships: { include: { role: true } } },
    });
  }

  async create(tenantId: string, dto: CreateUserDto) {
    await this.quotaService.checkUserQuota(tenantId);

    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = dto.password ? await bcrypt.hash(dto.password, 12) : null;

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.email.toLowerCase(),
          firstName: dto.firstName,
          lastName: dto.lastName,
          passwordHash,
          status: dto.password ? 'ACTIVE' : 'INVITED',
        },
      });

      await tx.userTenantMembership.create({
        data: {
          userId: user.id,
          tenantId,
          roleId: dto.roleId,
          isDefault: true,
        },
      });

      return tx.user.findFirstOrThrow({
        where: {
          id: user.id,
          deletedAt: null,
          memberships: { some: { tenantId } },
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          status: true,
          emailVerified: true,
          createdAt: true,
          updatedAt: true,
          memberships: {
            where: { tenantId },
            include: { role: true },
          },
        },
      });
    });
  }

  async update(tenantId: string, userId: string, dto: UpdateUserDto) {
    await this.findById(tenantId, userId);

    return this.prisma.user.update({
      where: { id: userId },
      data: { ...dto, status: dto.status as any },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
        memberships: {
          where: { tenantId },
          include: { role: true },
        },
      },
    });
  }

  async remove(tenantId: string, userId: string, actorId: string) {
    if (userId === actorId) {
      throw new BadRequestException('You cannot remove your own account');
    }

    await this.findById(tenantId, userId);

    await this.prisma.$transaction(async (tx) => {
      // Audit event first (before potential user deletion)
      await tx.auditEvent.create({
        data: {
          tenantId,
          action: AuditAction.USER_DISABLED,
          resourceType: 'user',
          resourceId: userId,
          userId: actorId,
        },
      });

      // Remove membership from this tenant
      await tx.userTenantMembership.delete({
        where: { userId_tenantId: { userId, tenantId } },
      });

      const remainingMemberships = await tx.userTenantMembership.count({
        where: { userId },
      });

      if (remainingMemberships === 0) {
        // Check if user owns any resources that would prevent hard delete
        const [assets, templates, envelopes] = await Promise.all([
          tx.documentAsset.count({ where: { uploadedById: userId } }),
          tx.template.count({ where: { createdById: userId } }),
          tx.envelope.count({ where: { createdById: userId } }),
        ]);

        if (assets === 0 && templates === 0 && envelopes === 0) {
          // No owned resources — safe to hard delete
          await tx.user.delete({ where: { id: userId } });
        } else {
          // Has owned resources — soft delete to preserve referential integrity
          await tx.user.update({
            where: { id: userId },
            data: { status: 'DISABLED', deletedAt: new Date() },
          });
        }
      }
    });

    return { removed: true, userId };
  }

  async inviteUser(tenantId: string, dto: CreateUserDto) {
    // Quota check
    await this.quotaService.checkUserQuota(tenantId);

    // Domain restriction check
    await this.checkDomainRestriction(tenantId, dto.email);

    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existing) {
      // Check for existing membership
      const existingMembership = await this.prisma.userTenantMembership.findUnique({
        where: { userId_tenantId: { userId: existing.id, tenantId } },
      });

      if (existingMembership && !existing.deletedAt) {
        throw new ConflictException('User is already a member of this tenant');
      }

      // Re-activate soft-deleted user
      if (existing.deletedAt || existing.status === 'DISABLED') {
        await this.prisma.user.update({
          where: { id: existing.id },
          data: {
            deletedAt: null,
            status: 'INVITED',
            firstName: dto.firstName,
            lastName: dto.lastName,
          },
        });
      }

      // Create membership if it doesn't exist, or update if it does
      if (existingMembership) {
        await this.prisma.userTenantMembership.update({
          where: { id: existingMembership.id },
          data: { roleId: dto.roleId },
        });
      } else {
        const existingMembershipCount = await this.prisma.userTenantMembership.count({
          where: { userId: existing.id },
        });

        await this.prisma.userTenantMembership.create({
          data: {
            userId: existing.id,
            tenantId,
            roleId: dto.roleId,
            isDefault: existingMembershipCount === 0,
          },
        });
      }

      const invitedUser = await this.findById(tenantId, existing.id);
      await this.notificationsService.sendInviteNotification(
        tenantId,
        invitedUser.email,
        `${invitedUser.firstName} ${invitedUser.lastName}`,
        invitedUser.memberships[0]?.role?.name || 'User',
      );
      return invitedUser;
    }

    // Create new user with INVITED status
    const invitedUser = await this.create(tenantId, { ...dto, password: undefined });
    await this.notificationsService.sendInviteNotification(
      tenantId,
      invitedUser.email,
      `${invitedUser.firstName} ${invitedUser.lastName}`,
      invitedUser.memberships[0]?.role?.name || 'User',
    );
    return invitedUser;
  }

  async changeRole(tenantId: string, userId: string, roleId: string, actorId: string) {
    const membership = await this.prisma.userTenantMembership.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      include: { role: true },
    });

    if (!membership) {
      throw new NotFoundException('User is not a member of this tenant');
    }

    // Verify the target role exists in this tenant
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, tenantId },
    });
    if (!role) {
      throw new NotFoundException('Role not found in this tenant');
    }

    const previousRole = membership.role.name;

    await this.prisma.userTenantMembership.update({
      where: { id: membership.id },
      data: { roleId },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: actorId,
        action: AuditAction.USER_UPDATED,
        resourceType: 'user',
        resourceId: userId,
        metadata: { action: 'role_changed', previousRole, newRole: role.name },
      },
    });

    return this.findById(tenantId, userId);
  }

  async getAllowedDomains(tenantId: string): Promise<string[]> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { allowedEmailDomains: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant.allowedEmailDomains
      ? tenant.allowedEmailDomains.split(',').map((d: string) => d.trim()).filter(Boolean)
      : [];
  }

  async setAllowedDomains(tenantId: string, domains: string[], actorId: string) {
    const cleanDomains = domains
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { allowedEmailDomains: cleanDomains.join(',') },
    });

    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: actorId,
        action: AuditAction.TENANT_UPDATED,
        resourceType: 'tenant',
        resourceId: tenantId,
        metadata: { action: 'update_allowed_domains', domains: cleanDomains },
      },
    });

    return { domains: cleanDomains };
  }

  private async checkDomainRestriction(tenantId: string, email: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { allowedEmailDomains: true },
    });

    if (!tenant?.allowedEmailDomains) return; // no restriction

    const allowedDomains = tenant.allowedEmailDomains
      .split(',')
      .map((d: string) => d.trim().toLowerCase())
      .filter(Boolean);

    if (allowedDomains.length === 0) return; // empty = no restriction

    const emailDomain = email.toLowerCase().split('@')[1];
    if (!allowedDomains.includes(emailDomain)) {
      throw new BadRequestException(
        `Email domain @${emailDomain} is not allowed. Allowed domains: ${allowedDomains.join(', ')}`,
      );
    }
  }
}
