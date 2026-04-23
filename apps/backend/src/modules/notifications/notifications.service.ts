import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as sendgrid from '@sendgrid/mail';
import * as crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { buildPaginationMeta } from '../../common/dto/pagination.dto';

type NotificationMetadata = Prisma.InputJsonValue | undefined;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly sendgridApiKey?: string;
  private readonly fromEmail?: string;
  private readonly fromName?: string;
  private readonly appWebUrl?: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.sendgridApiKey = this.config.get<string>('SENDGRID_API_KEY');
    this.fromEmail = this.config.get<string>('SENDGRID_FROM_EMAIL');
    this.fromName = this.config.get<string>('SENDGRID_FROM_NAME', 'Authentisign');
    this.appWebUrl = this.config.get<string>('APP_WEB_URL');

    if (this.sendgridApiKey) {
      sendgrid.setApiKey(this.sendgridApiKey);
    }
  }

  async sendInviteNotification(
    tenantId: string,
    recipientEmail: string,
    recipientName: string,
    roleName: string,
  ) {
    const subject = 'You have been invited to Authentisign';
    const inviteUrl = this.buildInviteUrl(recipientEmail, tenantId);
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
        <h2 style="margin-bottom: 16px;">You have been invited to ${this.fromName || 'Authentisign'}</h2>
        <p>Hello ${recipientName},</p>
        <p>You have been invited to join ${this.fromName || 'Authentisign'} with the <strong>${roleName}</strong> role.</p>
        <p>Use the link below to set your password and activate your account:</p>
        <p style="margin: 24px 0;">
          <a href="${inviteUrl}" style="background: #2563eb; color: #ffffff; padding: 12px 18px; text-decoration: none; border-radius: 6px; display: inline-block;">Set Password</a>
        </p>
        <p>If the button does not work, open this URL:</p>
        <p><a href="${inviteUrl}">${inviteUrl}</a></p>
      </div>
    `;

    return this.sendEmail(tenantId, recipientEmail, 'user_invite', subject, html, {
      inviteUrl,
      roleName,
    });
  }

  async sendEnvelopeNotification(
    tenantId: string,
    recipientEmail: string,
    type: string,
    subject: string,
    bodyText?: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
        <h2 style="margin-bottom: 16px;">${subject}</h2>
        <p>${bodyText || `You have a new ${type.replace(/_/g, ' ')} notification in Authentisign.`}</p>
      </div>
    `;

    return this.sendEmail(tenantId, recipientEmail, type, subject, html, metadata);
  }

  async sendEnvelopeSentNotification(
    tenantId: string,
    recipientEmail: string,
    envelopeSubject: string,
    actionUrl: string,
    actionLabel = 'Review and Sign',
    metadata?: Prisma.InputJsonValue,
  ) {
    const subject = `Please review and sign: ${envelopeSubject}`;
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
        <h2 style="margin-bottom: 16px;">${subject}</h2>
        <p>A document has been sent to you for review and signature in Authentisign.</p>
        <p style="margin: 24px 0;">
          <a href="${actionUrl}" style="background: #2563eb; color: #ffffff; padding: 12px 18px; text-decoration: none; border-radius: 6px; display: inline-block;">${actionLabel}</a>
        </p>
        <p>If the button does not work, open this URL:</p>
        <p><a href="${actionUrl}">${actionUrl}</a></p>
      </div>
    `;

    return this.sendEmail(tenantId, recipientEmail, 'envelope_sent', subject, html, {
      ...(metadata && typeof metadata === 'object' && !Array.isArray(metadata)
        ? (metadata as Prisma.InputJsonObject)
        : {}),
      actionUrl,
      actionLabel,
    });
  }

  async sendReminder(
    tenantId: string,
    recipientEmail: string,
    envelopeSubject: string,
    actionUrl: string,
    actionLabel = 'Open Signing Link',
    metadata?: Prisma.InputJsonValue,
  ) {
    const subject = `Reminder: ${envelopeSubject}`;
    const html = `
      <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.6;">
        <h2 style="margin-bottom: 16px;">${subject}</h2>
        <p>This is a reminder that a document is still waiting for your action in Authentisign.</p>
        <p style="margin: 24px 0;">
          <a href="${actionUrl}" style="background: #2563eb; color: #ffffff; padding: 12px 18px; text-decoration: none; border-radius: 6px; display: inline-block;">${actionLabel}</a>
        </p>
        <p>If the button does not work, open this URL:</p>
        <p><a href="${actionUrl}">${actionUrl}</a></p>
      </div>
    `;

    return this.sendEmail(tenantId, recipientEmail, 'reminder', subject, html, {
      ...(metadata && typeof metadata === 'object' && !Array.isArray(metadata)
        ? (metadata as Prisma.InputJsonObject)
        : {}),
      actionUrl,
      actionLabel,
    });
  }

  async logNotification(
    tenantId: string,
    recipientEmail: string,
    type: string,
    subject: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    return this.prisma.notificationLog.create({
      data: {
        tenantId,
        recipientEmail,
        type,
        subject,
        status: 'pending',
        metadata,
      },
    });
  }

  private buildInviteUrl(recipientEmail: string, tenantId: string) {
    const baseUrl = (this.appWebUrl || 'http://localhost:5173').replace(/\/$/, '');
    const token = this.buildInviteToken(recipientEmail, tenantId);
    return `${baseUrl}/accept-invite?email=${encodeURIComponent(recipientEmail)}&tenantId=${encodeURIComponent(tenantId)}&token=${encodeURIComponent(token)}`;
  }

  private buildInviteToken(recipientEmail: string, tenantId: string) {
    const payload = {
      email: recipientEmail.toLowerCase(),
      tenantId,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const secret = this.config.get<string>('JWT_SECRET') || 'signdoc-dev-secret';
    const signature = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');
    return `${encodedPayload}.${signature}`;
  }

  /**
   * Send a verification email with custom HTML (no tenant context required).
   * Used by the auth flow for email verification codes.
   */
  async sendVerificationEmail(recipientEmail: string, subject: string, html: string) {
    this.logger.log(`Sending verification email to ${recipientEmail}`);

    if (!this.sendgridApiKey || !this.fromEmail) {
      this.logger.warn('SendGrid is not configured; verification email delivery skipped');
      return { status: 'skipped', reason: 'SendGrid not configured' };
    }

    const [response] = await sendgrid.send({
      to: recipientEmail,
      from: {
        email: this.fromEmail,
        name: this.fromName,
      },
      subject,
      html,
    });

    this.logger.log(
      `Verification email sent to ${recipientEmail} (status: ${response?.statusCode})`,
    );
    return { status: 'sent', statusCode: response?.statusCode };
  }

  private async sendEmail(
    tenantId: string,
    recipientEmail: string,
    type: string,
    subject: string,
    html: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    this.logger.log(`Sending ${type} notification to ${recipientEmail}`);

    const log = await this.logNotification(tenantId, recipientEmail, type, subject, metadata);

    if (!this.sendgridApiKey || !this.fromEmail) {
      this.logger.warn('SendGrid is not configured; email delivery skipped');
      return this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: 'failed',
          failedAt: new Date(),
          failReason: 'SendGrid is not configured',
        },
      });
    }

    try {
      const [response] = await sendgrid.send({
        to: recipientEmail,
        from: {
          email: this.fromEmail,
          name: this.fromName,
        },
        subject,
        html,
      });

      const providerMessageId = this.getHeaderValue(response?.headers, 'x-message-id');
      const providerRequestId = this.getHeaderValue(response?.headers, 'x-request-id');

      return this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: 'sent',
          sentAt: new Date(),
          metadata: this.mergeMetadata(metadata, {
            provider: 'sendgrid',
            providerStatusCode: response?.statusCode ?? null,
            providerMessageId,
            providerRequestId,
          }),
        },
      });
    } catch (error) {
      const failReason = this.getFailureReason(error);
      this.logger.error(`Failed to send ${type} email to ${recipientEmail}: ${failReason}`);

      return this.prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: 'failed',
          failedAt: new Date(),
          failReason,
          metadata: this.mergeMetadata(metadata, {
            provider: 'sendgrid',
            providerStatusCode: this.getErrorStatusCode(error),
            providerResponseBody: this.getErrorBody(error),
          }),
        },
      });
    }
  }

  private mergeMetadata(
    baseMetadata: Prisma.InputJsonValue | undefined,
    extraMetadata: Record<string, Prisma.InputJsonValue | null>,
  ): NotificationMetadata {
    if (baseMetadata && typeof baseMetadata === 'object' && !Array.isArray(baseMetadata)) {
      return {
        ...(baseMetadata as Prisma.InputJsonObject),
        ...extraMetadata,
      };
    }

    if (baseMetadata !== undefined) {
      return {
        rawMetadata: baseMetadata,
        ...extraMetadata,
      };
    }

    return extraMetadata;
  }

  private getHeaderValue(
    headers: Record<string, string | string[] | undefined> | undefined,
    name: string,
  ) {
    if (!headers) {
      return null;
    }

    const value = headers[name] ?? headers[name.toLowerCase()];
    if (Array.isArray(value)) {
      return value[0] ?? null;
    }

    return value ?? null;
  }

  private getFailureReason(error: unknown) {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown SendGrid error';
  }

  private getErrorStatusCode(error: any) {
    return error?.code ?? error?.response?.statusCode ?? null;
  }

  private getErrorBody(error: any) {
    return error?.response?.body ?? null;
  }

  async findAllLogs(tenantId: string, query: { page?: number; limit?: number }) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const where = { tenantId };

    const [data, total] = await Promise.all([
      this.prisma.notificationLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notificationLog.count({ where }),
    ]);

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }
}
