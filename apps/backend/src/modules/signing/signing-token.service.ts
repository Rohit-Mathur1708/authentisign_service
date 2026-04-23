import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

const SIGNING_EXCHANGE_TOKEN_TYPE = 'signing_exchange';
type EnvelopeRecipientArgs = Prisma.EnvelopeRecipientDefaultArgs;

@Injectable()
export class SigningTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  private getSigningSecret() {
    return (
      this.config.get<string>('SIGNER_TOKEN_SECRET') ||
      this.config.get<string>('JWT_SECRET') ||
      'default-dev-key-change-in-production'
    );
  }

  private hashAccessToken(token: string) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  async issueExchangeToken(recipientId: string, accessToken: string) {
    return this.jwtService.signAsync(
      {
        sub: recipientId,
        typ: SIGNING_EXCHANGE_TOKEN_TYPE,
        accessTokenHash: this.hashAccessToken(accessToken),
      },
      {
        secret: this.getSigningSecret(),
        expiresIn: this.config.get<string>('SIGNING_EXCHANGE_TOKEN_EXPIRATION', '10m'),
      },
    );
  }

  private async resolveExchangeToken<T extends EnvelopeRecipientArgs>(
    token: string,
    args?: Prisma.SelectSubset<T, EnvelopeRecipientArgs>,
  ): Promise<Prisma.EnvelopeRecipientGetPayload<T>> {
    let payload: any;

    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: this.getSigningSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired signer token');
    }

    if (
      payload?.typ !== SIGNING_EXCHANGE_TOKEN_TYPE ||
      typeof payload?.sub !== 'string' ||
      typeof payload?.accessTokenHash !== 'string'
    ) {
      throw new UnauthorizedException('Invalid or expired signer token');
    }

    const recipient = await this.prisma.envelopeRecipient.findFirst({
      where: { id: payload.sub },
      ...(args ? (args as object) : {}),
    });

    if (!recipient?.accessToken) {
      throw new UnauthorizedException('Invalid or expired signer token');
    }

    if (this.hashAccessToken(recipient.accessToken) !== payload.accessTokenHash) {
      throw new UnauthorizedException('Invalid or expired signer token');
    }

    return recipient as Prisma.EnvelopeRecipientGetPayload<T>;
  }

  async resolveRecipientFromPublicToken<T extends EnvelopeRecipientArgs>(
    token: string,
    args?: Prisma.SelectSubset<T, EnvelopeRecipientArgs>,
  ): Promise<Prisma.EnvelopeRecipientGetPayload<T>> {
    if (!token) {
      throw new UnauthorizedException('Signer token is required');
    }

    const accessTokenRecipient = await this.prisma.envelopeRecipient.findUnique({
      where: { accessToken: token },
      ...(args ? (args as object) : {}),
    });

    if (accessTokenRecipient) {
      return accessTokenRecipient as Prisma.EnvelopeRecipientGetPayload<T>;
    }

    return this.resolveExchangeToken(token, args);
  }

  validateRecipientState<
    T extends {
      tokenExpiresAt?: Date | null;
      status?: string;
      envelope?: { status?: string } | null;
    },
  >(recipient: T | null): T {
    if (!recipient) {
      throw new UnauthorizedException('Invalid or expired signer token');
    }

    if (recipient.tokenExpiresAt && recipient.tokenExpiresAt < new Date()) {
      throw new UnauthorizedException('Signer token has expired');
    }

    if (recipient.status === 'COMPLETED') {
      throw new BadRequestException('Signing already completed');
    }

    if (recipient.status === 'DECLINED') {
      throw new BadRequestException('Signing was declined');
    }

    if (recipient.envelope?.status === 'VOIDED') {
      throw new BadRequestException('Envelope has been voided');
    }

    if (recipient.envelope?.status === 'EXPIRED') {
      throw new BadRequestException('Envelope has expired');
    }

    return recipient;
  }
}
