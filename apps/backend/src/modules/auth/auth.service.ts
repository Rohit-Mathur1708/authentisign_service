import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { LoginAttemptService } from './services/login-attempt.service';
import { validatePasswordAgainstPolicy } from './validators/password-policy.validator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { AuditAction, PASSWORD_RESET_TOKEN_TTL_MS } from '@signdoc/shared';

interface StoredCode {
  code: string;
  expiresAt: number;
  attempts: number;
}

interface InviteTokenPayload {
  email: string;
  tenantId: string;
  exp: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly verificationCodes = new Map<string, StoredCode>();
  private readonly CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
  private readonly MAX_ATTEMPTS = 5;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly notificationsService: NotificationsService,
    private readonly loginAttemptService: LoginAttemptService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existing) {
      throw new ConflictException('Email already registered');
    }

    // Validate password against default policy (no tenant exists yet during registration)
    validatePasswordAgainstPolicy(dto.password);

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.$transaction(
      async (tx) => {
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

        // Assign all system permissions to the admin role
        const allPermissions = await tx.permission.findMany();
        if (allPermissions.length > 0) {
          await tx.rolePermission.createMany({
            data: allPermissions.map((perm) => ({
              roleId: adminRole.id,
              permissionId: perm.id,
            })),
            skipDuplicates: true,
          });
        }

        // Create Editor role with limited permissions
        const editorRole = await tx.role.create({
          data: {
            tenantId: tenant.id,
            name: 'Editor',
            description: 'Can manage templates and envelopes',
            isSystem: true,
          },
        });

        const editorPermCodes = [
          'templates.read',
          'templates.create',
          'templates.update',
          'templates.publish',
          'envelopes.read',
          'envelopes.create',
          'envelopes.send',
          'envelopes.download',
          'audit.read',
          'reports.read',
        ];
        const editorPerms = allPermissions.filter((p) => editorPermCodes.includes(p.code));
        if (editorPerms.length > 0) {
          await tx.rolePermission.createMany({
            data: editorPerms.map((perm) => ({
              roleId: editorRole.id,
              permissionId: perm.id,
            })),
            skipDuplicates: true,
          });
        }

        // Create Viewer role with read-only permissions
        const viewerRole = await tx.role.create({
          data: {
            tenantId: tenant.id,
            name: 'Viewer',
            description: 'Read-only access',
            isSystem: true,
          },
        });

        const viewerPermCodes = ['templates.read', 'envelopes.read', 'audit.read', 'reports.read'];
        const viewerPerms = allPermissions.filter((p) => viewerPermCodes.includes(p.code));
        if (viewerPerms.length > 0) {
          await tx.rolePermission.createMany({
            data: viewerPerms.map((perm) => ({
              roleId: viewerRole.id,
              permissionId: perm.id,
            })),
            skipDuplicates: true,
          });
        }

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

        return {
          ...newUser,
          tenantId: tenant.id,
          role: adminRole.name,
          permissionCodes: allPermissions.map((p) => p.code),
        };
      },
      { timeout: 15000 },
    );

    const tokens = await this.generateTokens(user.id, user.email, user.tenantId, user.role);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        tenantId: user.tenantId,
        role: user.role,
        permissions: user.permissionCodes,
        isSuperAdmin: false,
      },
      tokens,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: {
        memberships: {
          orderBy: { createdAt: 'asc' },
          include: {
            role: { include: { permissions: { include: { permission: true } } } },
            tenant: { include: { securityPolicy: true } },
          },
        },
      },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    const membership =
      user.memberships.find((candidate) => candidate.isDefault) || user.memberships[0];
    if (!membership) {
      throw new UnauthorizedException('No active membership found');
    }

    // Safeguard: if this is the default (owner) membership and the role
    // is not Admin, auto-promote to Admin so the tenant creator always
    // retains full access even if the role was changed accidentally.
    if (membership.isDefault && membership.role.name !== 'Admin') {
      const adminRole = await this.prisma.role.findFirst({
        where: { tenantId: membership.tenantId, name: 'Admin', isSystem: true },
        include: { permissions: { include: { permission: true } } },
      });
      if (adminRole) {
        await this.prisma.userTenantMembership.update({
          where: { id: membership.id },
          data: { roleId: adminRole.id },
        });
        // Use the admin role for the rest of this login
        (membership as any).role = adminRole;
        (membership as any).roleId = adminRole.id;
      }
    }

    const tenantId = membership.tenantId;
    const securityPolicy = membership.tenant?.securityPolicy;
    const maxAttempts = securityPolicy?.maxLoginAttempts ?? 5;
    const lockoutMins = securityPolicy?.lockoutDurationMins ?? 30;

    // Check lockout BEFORE password validation
    const lockedUntil = await this.loginAttemptService.checkLockout(
      dto.email.toLowerCase(),
      tenantId,
    );
    if (lockedUntil) {
      const minutesLeft = Math.ceil((lockedUntil.getTime() - Date.now()) / 60000);
      throw new UnauthorizedException(
        `Account is temporarily locked. Try again in ${minutesLeft} minute(s).`,
      );
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      // Record failed attempt
      const result = await this.loginAttemptService.recordFailedAttempt(
        dto.email.toLowerCase(),
        tenantId,
        maxAttempts,
        lockoutMins,
      );
      if (result.locked) {
        throw new UnauthorizedException(
          `Account is temporarily locked due to too many failed attempts. Try again in ${lockoutMins} minute(s).`,
        );
      }
      throw new UnauthorizedException(
        `Invalid credentials. ${result.attemptsRemaining} attempt(s) remaining before lockout.`,
      );
    }

    // Successful password validation — reset attempts
    await this.loginAttemptService.resetAttempts(dto.email.toLowerCase(), tenantId);

    const permissions = membership.role.permissions.map((rp) => rp.permission.code);

    // Determine if MFA is required by policy
    const userMfaEnabled = user.mfaEnabled;
    const policyMfaRequired = securityPolicy?.mfaRequired ?? false;
    const policyMfaRequiredForAdmin = securityPolicy?.mfaRequiredForAdmin ?? false;
    const isAdmin = membership.role.name.toLowerCase() === 'admin';
    const mfaEnforced =
      userMfaEnabled || policyMfaRequired || (policyMfaRequiredForAdmin && isAdmin);

    if (mfaEnforced) {
      // Issue a short-lived MFA challenge token instead of full tokens
      const mfaChallengeToken = await this.jwtService.signAsync(
        { sub: user.id, tenantId, mfaChallenge: true },
        { expiresIn: '5m' },
      );

      return {
        mfaRequired: true,
        mfaChallengeToken,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
      };
    }

    // Audit login
    await this.prisma.auditEvent.create({
      data: {
        tenantId,
        userId: user.id,
        action: AuditAction.USER_LOGIN,
        resourceType: 'user',
        resourceId: user.id,
      },
    });

    const tokens = await this.generateTokens(
      user.id,
      user.email,
      tenantId,
      membership.role.name,
      permissions,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        tenantId,
        role: membership.role.name,
        permissions,
        isSuperAdmin: user.isSuperAdmin ?? false,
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

  async verifyMfaLogin(mfaChallengeToken: string, code: string) {
    let payload: any;
    try {
      payload = this.jwtService.verify(mfaChallengeToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired MFA challenge');
    }

    if (!payload.mfaChallenge) {
      throw new UnauthorizedException('Invalid MFA challenge token');
    }

    // Validate the MFA code
    const enrollment = await this.prisma.mfaEnrollment.findFirst({
      where: { userId: payload.sub, verified: true },
    });

    if (!enrollment) {
      throw new UnauthorizedException('MFA not enrolled');
    }

    // Validate TOTP code or recovery code
    const isValid =
      (enrollment.secret && this.verifyTotpCodeInternal(enrollment.secret, code)) ||
      enrollment.recoveryCodes.includes(code);

    if (!isValid) {
      throw new UnauthorizedException('Invalid MFA code');
    }

    // Consume recovery code if used
    if (enrollment.recoveryCodes.includes(code)) {
      await this.prisma.mfaEnrollment.update({
        where: { id: enrollment.id },
        data: { recoveryCodes: enrollment.recoveryCodes.filter((c) => c !== code) },
      });
    }

    // Now issue full tokens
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
      throw new UnauthorizedException('User not found or inactive');
    }

    const membership = user.memberships[0];
    if (!membership) {
      throw new UnauthorizedException('Membership not found');
    }

    const permissions = membership.role.permissions.map((rp) => rp.permission.code);

    await this.prisma.auditEvent.create({
      data: {
        tenantId: membership.tenantId,
        userId: user.id,
        action: AuditAction.USER_LOGIN,
        resourceType: 'user',
        resourceId: user.id,
        metadata: { mfaVerified: true },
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
        isSuperAdmin: user.isSuperAdmin ?? false,
      },
      tokens,
    };
  }

  private verifyTotpCodeInternal(secretHex: string, code: string): boolean {
    const timeStep = 30;
    const now = Math.floor(Date.now() / 1000);
    for (const offset of [-1, 0, 1]) {
      const counter = Math.floor(now / timeStep + offset);
      const buffer = Buffer.alloc(8);
      buffer.writeBigInt64BE(BigInt(counter));
      const hmac = crypto.createHmac('sha1', Buffer.from(secretHex, 'hex'));
      hmac.update(buffer);
      const hash = hmac.digest();
      const offsetByte = hash[hash.length - 1] & 0x0f;
      const binary =
        ((hash[offsetByte] & 0x7f) << 24) |
        ((hash[offsetByte + 1] & 0xff) << 16) |
        ((hash[offsetByte + 2] & 0xff) << 8) |
        (hash[offsetByte + 3] & 0xff);
      const otp = (binary % 1000000).toString().padStart(6, '0');
      if (otp === code) return true;
    }
    return false;
  }

  async acceptInvite(dto: AcceptInviteDto) {
    const email = dto.email.toLowerCase().trim();
    const invitePayload = this.verifyInviteToken(dto.token);

    if (invitePayload.email !== email || invitePayload.tenantId !== dto.tenantId) {
      throw new BadRequestException('Invalid or expired invitation link');
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          where: { tenantId: dto.tenantId },
        },
      },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException('Invitation is no longer valid');
    }

    const membership = user.memberships[0];
    if (!membership) {
      throw new BadRequestException('Invitation is no longer valid');
    }

    if (user.status === 'ACTIVE' && user.passwordHash) {
      throw new ConflictException('This invitation has already been accepted. Please sign in.');
    }

    if (user.status !== 'INVITED' && !user.passwordHash) {
      throw new BadRequestException('Invitation is no longer valid');
    }

    // Validate password against tenant security policy
    const securityPolicy = await this.prisma.tenantSecurityPolicy.findUnique({
      where: { tenantId: dto.tenantId },
    });
    validatePasswordAgainstPolicy(dto.password, securityPolicy);

    const passwordHash = await bcrypt.hash(dto.password, 12);

    await this.prisma.$transaction(async (tx) => {
      const hasDefaultMembership = await tx.userTenantMembership.count({
        where: {
          userId: user.id,
          isDefault: true,
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          status: 'ACTIVE',
          emailVerified: true,
          deletedAt: null,
        },
      });

      if (!hasDefaultMembership) {
        await tx.userTenantMembership.update({
          where: { id: membership.id },
          data: { isDefault: true },
        });
      }

      await tx.auditEvent.create({
        data: {
          tenantId: dto.tenantId,
          userId: user.id,
          action: AuditAction.USER_UPDATED,
          resourceType: 'user',
          resourceId: user.id,
          metadata: {
            source: 'invite_acceptance',
          },
        },
      });
    });

    return {
      message: 'Invitation accepted successfully. You can now sign in.',
      email,
    };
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
      case 's':
        return value;
      case 'm':
        return value * 60;
      case 'h':
        return value * 3600;
      case 'd':
        return value * 86400;
      default:
        return 900;
    }
  }

  private verifyInviteToken(token: string): InviteTokenPayload {
    const [encodedPayload, encodedSignature] = token.split('.');
    if (!encodedPayload || !encodedSignature) {
      throw new BadRequestException('Invalid or expired invitation link');
    }

    const secret = this.config.get<string>('JWT_SECRET') || 'signdoc-dev-secret';
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');

    const providedSignature = Buffer.from(encodedSignature);
    const computedSignature = Buffer.from(expectedSignature);

    if (
      providedSignature.length !== computedSignature.length ||
      !crypto.timingSafeEqual(providedSignature, computedSignature)
    ) {
      throw new BadRequestException('Invalid or expired invitation link');
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as InviteTokenPayload;

      if (
        !parsed.email ||
        !parsed.tenantId ||
        typeof parsed.exp !== 'number' ||
        parsed.exp < Date.now()
      ) {
        throw new Error('expired');
      }

      return {
        email: parsed.email.toLowerCase(),
        tenantId: parsed.tenantId,
        exp: parsed.exp,
      };
    } catch {
      throw new BadRequestException('Invalid or expired invitation link');
    }
  }

  // ===== VERIFICATION CODE FLOW =====

  async sendVerificationCode(email: string) {
    const normalizedEmail = email.toLowerCase().trim();

    // Generate cryptographically secure 6-digit code
    const code = crypto.randomInt(100000, 999999).toString();

    // Store with TTL
    this.verificationCodes.set(normalizedEmail, {
      code,
      expiresAt: Date.now() + this.CODE_TTL_MS,
      attempts: 0,
    });

    // Schedule cleanup
    setTimeout(() => {
      const stored = this.verificationCodes.get(normalizedEmail);
      if (stored && stored.code === code) {
        this.verificationCodes.delete(normalizedEmail);
      }
    }, this.CODE_TTL_MS);

    // Send email via NotificationsService's SendGrid integration
    const appName = this.config.get<string>('SENDGRID_FROM_NAME', 'Authentisign');
    const html = this.buildVerificationEmailHtml(code, appName);

    try {
      await this.notificationsService.sendVerificationEmail(
        normalizedEmail,
        `${code} is your ${appName} verification code`,
        html,
      );
    } catch (error) {
      this.logger.error(`Failed to send verification code to ${normalizedEmail}: ${error}`);
    }

    this.logger.log(`Verification code sent to ${normalizedEmail}`);
    return { message: 'Verification code sent', email: normalizedEmail };
  }

  async verifyCode(email: string, code: string) {
    const normalizedEmail = email.toLowerCase().trim();
    const stored = this.verificationCodes.get(normalizedEmail);

    if (!stored) {
      throw new BadRequestException('No verification code found. Please request a new one.');
    }

    if (Date.now() > stored.expiresAt) {
      this.verificationCodes.delete(normalizedEmail);
      throw new BadRequestException('Verification code has expired. Please request a new one.');
    }

    stored.attempts += 1;
    if (stored.attempts > this.MAX_ATTEMPTS) {
      this.verificationCodes.delete(normalizedEmail);
      throw new BadRequestException('Too many attempts. Please request a new code.');
    }

    if (stored.code !== code) {
      throw new BadRequestException('Invalid verification code.');
    }

    // Code is valid — clean up
    this.verificationCodes.delete(normalizedEmail);

    return { message: 'Code verified successfully', verified: true, email: normalizedEmail };
  }

  private buildVerificationEmailHtml(code: string, appName: string): string {
    const digits = code.split('');
    const digitBoxes = digits
      .map(
        (d) =>
          `<td style="width:48px;height:56px;text-align:center;vertical-align:middle;font-size:28px;font-weight:700;font-family:'SF Mono',SFMono-Regular,Consolas,'Liberation Mono',Menlo,monospace;color:#ffffff;background-color:#1a1a2e;border-radius:12px;border:1px solid #2d2d44;letter-spacing:0;">${d}</td>`,
      )
      .join('<td style="width:8px;"></td>');

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>Your Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#0a0a0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0a0a0f;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;">

          <!-- Logo -->
          <tr>
            <td align="center" style="padding-bottom:32px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="width:40px;height:40px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border-radius:10px;text-align:center;vertical-align:middle;">
                    <span style="font-size:20px;font-weight:700;color:#ffffff;line-height:40px;">✦</span>
                  </td>
                  <td style="padding-left:12px;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">
                    ${appName}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Card -->
          <tr>
            <td style="background-color:#12121a;border:1px solid #1e1e2e;border-radius:16px;padding:48px 40px;">

              <!-- Heading -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding-bottom:8px;">
                    <h1 style="margin:0;font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">
                      Verification Code
                    </h1>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom:32px;">
                    <p style="margin:0;font-size:15px;color:#8888a0;line-height:1.5;">
                      Enter this code to verify your identity
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Code Digits -->
              <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 32px;">
                <tr>
                  ${digitBoxes}
                </tr>
              </table>

              <!-- Divider -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:0 0 24px;">
                    <div style="height:1px;background:linear-gradient(90deg,transparent,#2d2d44,transparent);"></div>
                  </td>
                </tr>
              </table>

              <!-- Info -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <table role="presentation" cellpadding="0" cellspacing="0" style="background-color:#1a1a2e;border-radius:10px;padding:16px 20px;">
                      <tr>
                        <td style="padding:12px 16px;">
                          <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#6366f1;text-transform:uppercase;letter-spacing:0.08em;">
                            Expires in
                          </p>
                          <p style="margin:0;font-size:14px;color:#c0c0d0;">
                            10 minutes
                          </p>
                        </td>
                        <td style="width:1px;background-color:#2d2d44;padding:0;"></td>
                        <td style="padding:12px 16px;">
                          <p style="margin:0 0 4px;font-size:12px;font-weight:600;color:#6366f1;text-transform:uppercase;letter-spacing:0.08em;">
                            For
                          </p>
                          <p style="margin:0;font-size:14px;color:#c0c0d0;">
                            Sign-in verification
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Security Notice -->
          <tr>
            <td style="padding:24px 0 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1a1520;border:1px solid #2d1f30;border-radius:12px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="vertical-align:top;padding-right:12px;">
                          <span style="font-size:16px;">🔒</span>
                        </td>
                        <td>
                          <p style="margin:0;font-size:13px;color:#a08090;line-height:1.5;">
                            If you didn't request this code, you can safely ignore this email.
                            Never share your verification code with anyone.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding:32px 0 0;">
              <p style="margin:0 0 8px;font-size:12px;color:#555570;">
                &copy; ${new Date().getFullYear()} ${appName}. All rights reserved.
              </p>
              <p style="margin:0;font-size:11px;color:#3a3a50;">
                This is an automated message — please do not reply.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  // ===== FORGOT / RESET PASSWORD FLOW =====

  async forgotPassword(email: string) {
    const normalizedEmail = email.toLowerCase().trim();

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        memberships: { take: 1 },
      },
    });

    // Always return success to prevent email enumeration
    if (!user || user.status !== 'ACTIVE') {
      return { message: 'If that email is registered, a reset link has been sent.' };
    }

    // Generate cryptographically secure token
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    // Store hashed token in DB
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
      },
    });

    // Build reset URL
    const appWebUrl = (this.config.get<string>('APP_WEB_URL') || 'http://localhost:5173').replace(
      /\/$/,
      '',
    );
    const resetUrl = `${appWebUrl}/reset-password?token=${rawToken}`;

    // Send email
    const appName = this.config.get<string>('SENDGRID_FROM_NAME', 'Authentisign');
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
        <h2>Reset Your Password</h2>
        <p>Hello ${user.firstName || ''},</p>
        <p>We received a request to reset your password for ${appName}.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #2563eb; color: #ffffff; padding: 12px 18px; text-decoration: none; border-radius: 6px; display: inline-block;">Reset Password</a>
        </p>
        <p>This link expires in 1 hour.</p>
        <p>If you didn't request this reset, you can safely ignore this email.</p>
      </div>
    `;

    try {
      await this.notificationsService.sendVerificationEmail(
        normalizedEmail,
        `Reset your ${appName} password`,
        html,
      );
    } catch (error) {
      this.logger.error(`Failed to send password reset email to ${normalizedEmail}: ${error}`);
    }

    // Audit
    if (user.memberships[0]) {
      await this.prisma.auditEvent.create({
        data: {
          tenantId: user.memberships[0].tenantId,
          userId: user.id,
          action: AuditAction.USER_PASSWORD_RESET_REQUESTED,
          resourceType: 'user',
          resourceId: user.id,
        },
      });
    }

    return { message: 'If that email is registered, a reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            memberships: { take: 1 },
          },
        },
      },
    });

    if (!resetToken) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    if (resetToken.usedAt) {
      throw new BadRequestException('This reset link has already been used');
    }

    if (resetToken.expiresAt < new Date()) {
      throw new BadRequestException('This reset link has expired');
    }

    // Validate password against tenant security policy
    const tenantId = resetToken.user.memberships[0]?.tenantId;
    if (tenantId) {
      const securityPolicy = await this.prisma.tenantSecurityPolicy.findUnique({
        where: { tenantId },
      });
      validatePasswordAgainstPolicy(newPassword, securityPolicy);
    } else {
      validatePasswordAgainstPolicy(newPassword);
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      });

      await tx.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      });

      // Invalidate all other reset tokens for this user
      await tx.passwordResetToken.updateMany({
        where: {
          userId: resetToken.userId,
          id: { not: resetToken.id },
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });
    });

    // Audit
    if (resetToken.user.memberships[0]) {
      await this.prisma.auditEvent.create({
        data: {
          tenantId: resetToken.user.memberships[0].tenantId,
          userId: resetToken.userId,
          action: AuditAction.USER_PASSWORD_RESET_COMPLETED,
          resourceType: 'user',
          resourceId: resetToken.userId,
        },
      });
    }

    return { message: 'Password has been reset successfully. You can now sign in.' };
  }
}
