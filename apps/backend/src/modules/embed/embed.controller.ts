import { Controller, Get, Post, Body, Param, Res } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { Response } from 'express';
import { EmbedService } from './embed.service';
import { CreateEmbedSessionDto } from './dto/create-embed-session.dto';
import { CurrentTenantId, Public, SignerRoute } from '../../common/decorators';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import * as fs from 'fs';

@ApiTags('Embed')
@Controller('embed')
export class EmbedController {
  private sdkCache: { content: string; etag: string } | null = null;

  constructor(
    private readonly embedService: EmbedService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Public endpoint: serves the AuthentiSign JS SDK for tenants to embed.
   * Cached in memory after first read for performance.
   */
  @Get('sdk.js')
  @Public()
  @ApiOperation({
    summary: 'Get the AuthentiSign Embed SDK',
    description:
      'Returns the JavaScript SDK that tenants include on their pages to render the signing popup. Served with aggressive caching headers.',
  })
  @ApiResponse({ status: 200, description: 'SDK JavaScript file' })
  async getSDK(@Res() res: Response) {
    if (!this.sdkCache) {
      const sdkPath = path.join(__dirname, 'sdk', 'authentisign-embed.js');
      const content = fs.readFileSync(sdkPath, 'utf-8');
      const hash = Buffer.from(content).toString('base64').slice(0, 16);
      this.sdkCache = { content, etag: `"sdk-${hash}"` };
    }

    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.setHeader('ETag', this.sdkCache.etag);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(this.sdkCache.content);
  }

  /**
   * Authenticated endpoint: tenants create embed sessions for their users.
   */
  @Post('sessions')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create an embedded signing session',
    description:
      'Creates a short-lived token used to embed the signing UI inside an iframe. The returned token must be passed to the embed iframe URL.',
  })
  @ApiResponse({
    status: 201,
    description: 'Embed session created',
    schema: {
      example: {
        token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        embedUrl: 'https://app.example.com/embed/sign?token=eyJ...',
        expiresAt: '2026-04-06T11:00:00.000Z',
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid envelopeId or recipientId' })
  @ApiResponse({ status: 403, description: 'Envelope or recipient does not belong to tenant' })
  createSession(@CurrentTenantId() tenantId: string, @Body() dto: CreateEmbedSessionDto) {
    return this.embedService.createSession(tenantId, dto);
  }

  /**
   * Public endpoint: the embed iframe calls this to load the session.
   * Sets CSP frame-ancestors to allow embedding.
   */
  @Get('sessions/:token')
  @SignerRoute()
  @ApiOperation({
    summary: 'Get embedded signing session (public, token-based)',
    description:
      'Loaded by the iframe to initialize the embedded signing experience. Sets appropriate CSP headers.',
  })
  @ApiParam({
    name: 'token',
    description: 'Embed session token returned by POST /embed/sessions',
    type: String,
  })
  @ApiResponse({ status: 200, description: 'Embed session loaded' })
  @ApiResponse({ status: 401, description: 'Invalid or expired embed token' })
  async getSession(@Param('token') token: string, @Res({ passthrough: true }) res: Response) {
    const corsOrigins = this.config.get<string>('CORS_ORIGINS', 'http://localhost:5173');
    const allowedOrigins = corsOrigins
      .split(',')
      .map((o) => o.trim())
      .join(' ');

    // Allow this page to be framed by allowed origins
    res.setHeader('Content-Security-Policy', `frame-ancestors 'self' ${allowedOrigins}`);
    res.removeHeader('X-Frame-Options');

    return this.embedService.getSession(token);
  }

  /**
   * Public endpoint: report events from embed context for audit/analytics.
   */
  @Post('sessions/:token/events')
  @SignerRoute()
  @ApiOperation({
    summary: 'Report an event from the embedded signing session',
    description:
      'Used by the embed iframe to report lifecycle events (e.g., signing_started, signing_completed) back to the platform for audit and analytics.',
  })
  @ApiParam({ name: 'token', description: 'Embed session token', type: String })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['event'],
      properties: {
        event: {
          type: 'string',
          example: 'signing_started',
          description: 'Event name (e.g. signing_started, field_filled, signing_completed)',
        },
        metadata: {
          type: 'object',
          additionalProperties: true,
          example: { step: 'signature', fieldId: 'uuid' },
          description: 'Optional contextual metadata for the event',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Event recorded' })
  @ApiResponse({ status: 401, description: 'Invalid embed token' })
  reportEvent(
    @Param('token') token: string,
    @Body() body: { event: string; metadata?: Record<string, unknown> },
  ) {
    return this.embedService.reportEvent(token, body.event, body.metadata);
  }
}
