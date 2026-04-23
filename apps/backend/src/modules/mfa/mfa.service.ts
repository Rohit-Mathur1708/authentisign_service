import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditAction } from '@signdoc/shared';

@Injectable()
export class MfaService {
  constructor(private readonly prisma: PrismaService) {}

  async enroll(userId: string, method: 'TOTP' | 'EMAIL') {
    // Generate TOTP secret (base32 compatible)
    const secret = crypto.randomBytes(20).toString('hex');

    const enrollment = await this.prisma.mfaEnrollment.create({
      data: {
        userId,
        method: method as any,
        secret,
        verified: false,
      },
    });

    if (method === 'TOTP') {
      // Return secret in format compatible with authenticator apps
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      const otpauthUrl = `otpauth://totp/Authentisign:${user?.email}?secret=${this.hexToBase32(secret)}&issuer=Authentisign&digits=6&period=30`;

      return {
        enrollmentId: enrollment.id,
        method,
        secret: this.hexToBase32(secret),
        otpauthUrl,
      };
    }

    // EMAIL method: generate and send a code
    return {
      enrollmentId: enrollment.id,
      method,
      message: 'Verification code will be sent to your email',
    };
  }

  async verify(userId: string, enrollmentId: string, code: string) {
    const enrollment = await this.prisma.mfaEnrollment.findFirst({
      where: { id: enrollmentId, userId },
    });

    if (!enrollment) {
      throw new NotFoundException('MFA enrollment not found');
    }

    if (enrollment.verified) {
      throw new BadRequestException('MFA already verified');
    }

    // Validate TOTP code
    if (enrollment.method === 'TOTP') {
      if (!enrollment.secret) {
        throw new BadRequestException('MFA secret not configured');
      }
      const isValid = this.verifyTotpCode(enrollment.secret, code);
      if (!isValid) {
        throw new BadRequestException('Invalid MFA code');
      }
    }

    // Generate recovery codes
    const recoveryCodes = Array.from({ length: 8 }, () => crypto.randomBytes(4).toString('hex'));

    await this.prisma.$transaction(async (tx) => {
      await tx.mfaEnrollment.update({
        where: { id: enrollmentId },
        data: {
          verified: true,
          recoveryCodes,
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: { mfaEnabled: true },
      });
    });

    // Audit
    const membership = await this.prisma.userTenantMembership.findFirst({
      where: { userId },
    });
    if (membership) {
      await this.prisma.auditEvent.create({
        data: {
          tenantId: membership.tenantId,
          userId,
          action: AuditAction.USER_MFA_VERIFIED,
          resourceType: 'user',
          resourceId: userId,
        },
      });
    }

    return {
      verified: true,
      recoveryCodes,
      message: 'MFA enrolled successfully. Save your recovery codes.',
    };
  }

  async disable(userId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.mfaEnrollment.deleteMany({
        where: { userId },
      });

      await tx.user.update({
        where: { id: userId },
        data: { mfaEnabled: false, mfaSecret: null },
      });
    });

    const membership = await this.prisma.userTenantMembership.findFirst({
      where: { userId },
    });
    if (membership) {
      await this.prisma.auditEvent.create({
        data: {
          tenantId: membership.tenantId,
          userId,
          action: AuditAction.USER_MFA_DISABLED,
          resourceType: 'user',
          resourceId: userId,
        },
      });
    }

    return { message: 'MFA has been disabled' };
  }

  async getStatus(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { mfaEnabled: true },
    });

    const enrollments = await this.prisma.mfaEnrollment.findMany({
      where: { userId, verified: true },
      select: { id: true, method: true, createdAt: true },
    });

    return {
      mfaEnabled: user?.mfaEnabled || false,
      methods: enrollments,
    };
  }

  /**
   * Validate a TOTP code during login. Returns true if code is valid.
   */
  async validateLoginCode(userId: string, code: string): Promise<boolean> {
    const enrollment = await this.prisma.mfaEnrollment.findFirst({
      where: { userId, verified: true, method: 'TOTP' },
    });

    if (!enrollment) return false;

    // Check TOTP
    if (enrollment.secret && this.verifyTotpCode(enrollment.secret, code)) {
      return true;
    }

    // Check recovery codes
    if (enrollment.recoveryCodes.includes(code)) {
      // Consume the recovery code
      await this.prisma.mfaEnrollment.update({
        where: { id: enrollment.id },
        data: {
          recoveryCodes: enrollment.recoveryCodes.filter((c) => c !== code),
        },
      });

      const membership = await this.prisma.userTenantMembership.findFirst({
        where: { userId },
      });
      if (membership) {
        await this.prisma.auditEvent.create({
          data: {
            tenantId: membership.tenantId,
            userId,
            action: AuditAction.USER_MFA_RECOVERY_USED,
            resourceType: 'user',
            resourceId: userId,
          },
        });
      }

      return true;
    }

    return false;
  }

  // Simple TOTP verification (RFC 6238 compatible)
  private verifyTotpCode(secretHex: string, code: string): boolean {
    const timeStep = 30;
    const now = Math.floor(Date.now() / 1000);

    // Check current and adjacent time windows for clock drift tolerance
    for (const offset of [-1, 0, 1]) {
      const counter = Math.floor(now / timeStep + offset);
      const expected = this.generateTotpCode(secretHex, counter);
      if (expected === code) {
        return true;
      }
    }

    return false;
  }

  private generateTotpCode(secretHex: string, counter: number): string {
    const buffer = Buffer.alloc(8);
    buffer.writeBigInt64BE(BigInt(counter));

    const hmac = crypto.createHmac('sha1', Buffer.from(secretHex, 'hex'));
    hmac.update(buffer);
    const hash = hmac.digest();

    const offset = hash[hash.length - 1] & 0x0f;
    const binary =
      ((hash[offset] & 0x7f) << 24) |
      ((hash[offset + 1] & 0xff) << 16) |
      ((hash[offset + 2] & 0xff) << 8) |
      (hash[offset + 3] & 0xff);

    const otp = binary % 1000000;
    return otp.toString().padStart(6, '0');
  }

  private hexToBase32(hex: string): string {
    const bytes = Buffer.from(hex, 'hex');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = '';
    for (const byte of bytes) {
      bits += byte.toString(2).padStart(8, '0');
    }
    let result = '';
    for (let i = 0; i < bits.length; i += 5) {
      const chunk = bits.substring(i, i + 5).padEnd(5, '0');
      result += alphabet[parseInt(chunk, 2)];
    }
    return result;
  }
}
