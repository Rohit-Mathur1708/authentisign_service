import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class LoginAttemptService {
  private readonly logger = new Logger(LoginAttemptService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check if the account is currently locked out.
   * Returns the lockedUntil date if locked, null otherwise.
   */
  async checkLockout(email: string, tenantId: string): Promise<Date | null> {
    const record = await this.prisma.loginAttempt.findFirst({
      where: { email, tenantId },
    });

    if (!record?.lockedUntil) return null;

    if (record.lockedUntil > new Date()) {
      return record.lockedUntil;
    }

    // Lockout has expired — clear it
    await this.prisma.loginAttempt.update({
      where: { id: record.id },
      data: { attemptCount: 0, lockedUntil: null },
    });
    return null;
  }

  /**
   * Record a failed login attempt. If maxAttempts is reached, set lockout.
   */
  async recordFailedAttempt(
    email: string,
    tenantId: string,
    maxAttempts: number,
    lockoutDurationMins: number,
  ): Promise<{ locked: boolean; attemptsRemaining: number }> {
    let record = await this.prisma.loginAttempt.findFirst({
      where: { email, tenantId },
    });

    if (!record) {
      record = await this.prisma.loginAttempt.create({
        data: { email, tenantId, attemptCount: 1, lastAttemptAt: new Date() },
      });
    } else {
      record = await this.prisma.loginAttempt.update({
        where: { id: record.id },
        data: { attemptCount: { increment: 1 }, lastAttemptAt: new Date() },
      });
    }

    if (record.attemptCount >= maxAttempts) {
      const lockedUntil = new Date(Date.now() + lockoutDurationMins * 60 * 1000);
      await this.prisma.loginAttempt.update({
        where: { id: record.id },
        data: { lockedUntil },
      });
      this.logger.warn(
        `Account locked: ${email} (tenant: ${tenantId}) until ${lockedUntil.toISOString()}`,
      );
      return { locked: true, attemptsRemaining: 0 };
    }

    return { locked: false, attemptsRemaining: maxAttempts - record.attemptCount };
  }

  /**
   * Reset attempt counter on successful login.
   */
  async resetAttempts(email: string, tenantId: string): Promise<void> {
    const record = await this.prisma.loginAttempt.findFirst({
      where: { email, tenantId },
    });

    if (record) {
      await this.prisma.loginAttempt.update({
        where: { id: record.id },
        data: { attemptCount: 0, lockedUntil: null },
      });
    }
  }
}
