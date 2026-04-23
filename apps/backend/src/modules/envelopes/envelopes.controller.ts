import { Controller, Get, Post, Body, Param, Query, Res } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { Response } from 'express';
import { EnvelopesService } from './envelopes.service';
import { CreateEnvelopeDto } from './dto/create-envelope.dto';
import { VoidEnvelopeDto } from './dto/void-envelope.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser, CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('Envelopes')
@ApiBearerAuth()
@Controller('envelopes')
export class EnvelopesController {
  constructor(private readonly envelopesService: EnvelopesService) {}

  @Post()
  @RequirePermissions('envelopes.create')
  @ApiOperation({
    summary: 'Create a new envelope',
    description:
      'Creates an envelope in DRAFT status. Recipients must be embedded in the request body. Optionally link a published template via `templateId`. If the template has VARIABLE fields, provide a `variables` object mapping each variableKey to its prefill value. Call POST /:id/send to dispatch signing invitations.',
  })
  @ApiResponse({
    status: 201,
    description: 'Envelope created in DRAFT status',
    schema: {
      example: {
        id: 'uuid',
        subject: 'Please sign this NDA',
        status: 'DRAFT',
        templateId: 'uuid',
        templateVersionId: 'uuid',
        variables: { employee_name: 'Jane Smith', employee_id: 'EMP-1234' },
        expiresAt: '2026-05-06T23:59:59.000Z',
        createdAt: '2026-04-06T10:00:00.000Z',
        recipients: [
          {
            id: 'uuid',
            name: 'Jane Doe',
            email: 'jane@example.com',
            recipientType: 'SIGNER',
            recipientRole: 'signer_1',
            routingOrder: 1,
            status: 'PENDING',
          },
        ],
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Validation error in request body' })
  @ApiResponse({ status: 403, description: 'Missing envelopes.create permission' })
  create(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateEnvelopeDto,
  ) {
    return this.envelopesService.create(tenantId, user.id, dto);
  }

  @Get()
  @RequirePermissions('envelopes.read')
  @ApiOperation({ summary: 'List all envelopes' })
  @ApiResponse({ status: 200, description: 'Paginated envelope list' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.envelopesService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermissions('envelopes.read')
  @ApiOperation({ summary: 'Get envelope by ID' })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiResponse({ status: 200, description: 'Envelope details' })
  @ApiResponse({ status: 404, description: 'Envelope not found' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.findById(tenantId, id);
  }

  @Post(':id/send')
  @RequirePermissions('envelopes.send')
  @ApiOperation({
    summary: 'Send an envelope to recipients',
    description:
      'Transitions the envelope from DRAFT to SENT. Generates signing tokens and sends email invitations to routingOrder=1 recipients. Envelope must have recipients defined in CreateEnvelopeDto.',
  })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiResponse({
    status: 201,
    description: 'Envelope sent successfully',
    schema: { example: { id: 'uuid', status: 'SENT', sentAt: '2026-04-06T10:35:00.000Z' } },
  })
  @ApiResponse({ status: 400, description: 'Envelope has no recipients or documents' })
  @ApiResponse({ status: 409, description: 'Envelope is not in DRAFT status' })
  send(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.send(tenantId, id);
  }

  @Post(':id/void')
  @RequirePermissions('envelopes.void')
  @ApiOperation({
    summary: 'Void an envelope',
    description:
      'Cancels a SENT or IN_PROGRESS envelope. All pending recipients are notified. A reason must be provided.',
  })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiResponse({
    status: 201,
    description: 'Envelope voided',
    schema: {
      example: {
        id: 'uuid',
        status: 'VOIDED',
        voidedAt: '2026-04-06T11:00:00.000Z',
        voidReason: 'Sent to wrong recipient',
      },
    },
  })
  @ApiResponse({ status: 409, description: 'Envelope cannot be voided in its current status' })
  void(@CurrentTenantId() tenantId: string, @Param('id') id: string, @Body() dto: VoidEnvelopeDto) {
    return this.envelopesService.void(tenantId, id, dto);
  }

  @Post(':id/remind')
  @RequirePermissions('envelopes.send')
  @ApiOperation({
    summary: 'Send reminders to pending recipients',
    description:
      'Resends signing invitation emails to all recipients with status SENT who have not yet completed signing.',
  })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiResponse({ status: 201, description: 'Reminders dispatched' })
  remind(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.remind(tenantId, id);
  }

  @Post(':id/complete')
  @RequirePermissions('envelopes.send')
  @ApiOperation({ summary: 'Mark envelope as completed' })
  complete(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.complete(tenantId, id);
  }

  @Get(':id/timeline')
  @RequirePermissions('envelopes.read')
  @ApiOperation({
    summary: 'Get envelope audit timeline',
    description:
      'Returns chronological audit events for the envelope including status changes, recipient actions, reminders, and downloads.',
  })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiResponse({ status: 200, description: 'Audit event timeline' })
  getTimeline(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.getTimeline(tenantId, id);
  }

  @Get(':id/download')
  @RequirePermissions('envelopes.download')
  @ApiOperation({
    summary: 'Download finalized signed PDF',
    description:
      'Returns the completed PDF with all field values rendered. Available only when envelope status is COMPLETED.',
  })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiResponse({
    status: 200,
    description: 'PDF binary stream',
    content: { 'application/pdf': {} },
  })
  @ApiResponse({ status: 409, description: 'Envelope not yet completed' })
  async downloadFinal(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const result = await this.envelopesService.downloadFinal(tenantId, id);

    if (result.type === 'html') {
      // Builder-mode: return HTML document for browser-based print-to-PDF
      const htmlBuffer = Buffer.from(result.html, 'utf8');
      res.set({
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="${result.subject}.html"`,
        'Content-Length': htmlBuffer.length.toString(),
        'X-Document-Type': 'builder-html',
      });
      res.end(htmlBuffer);
    } else {
      // PDF-overlay mode: return PDF
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="document.pdf"`,
        'Content-Length': result.data.length.toString(),
      });
      res.end(result.data);
    }
  }

  @Get(':id/download/:recipientId')
  @RequirePermissions('envelopes.download')
  @ApiOperation({
    summary: 'Download signed PDF for a specific recipient',
    description: "Returns the PDF with only this recipient's field values rendered.",
  })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiParam({ name: 'recipientId', description: 'Recipient UUID', type: String })
  @ApiResponse({
    status: 200,
    description: 'PDF binary stream',
    content: { 'application/pdf': {} },
  })
  async downloadForRecipient(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Param('recipientId') recipientId: string,
    @Res() res: Response,
  ) {
    const result = await this.envelopesService.downloadForRecipient(tenantId, id, recipientId);

    if (result.type === 'html') {
      const safeName = result.recipientName.replace(/[^a-zA-Z0-9_\-\. ]/g, '').trim() || 'signer';
      const htmlBuffer = Buffer.from(result.html, 'utf8');
      res.set({
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="${safeName}-signed.html"`,
        'Content-Length': htmlBuffer.length.toString(),
        'X-Document-Type': 'builder-html',
      });
      res.end(htmlBuffer);
    } else {
      const safeName = result.recipientName.replace(/[^a-zA-Z0-9_\-\. ]/g, '').trim() || 'signer';
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${safeName}-signed.pdf"`,
        'Content-Length': result.buffer.length.toString(),
      });
      res.end(result.buffer);
    }
  }

  @Get(':id/certificate')
  @RequirePermissions('envelopes.download')
  @ApiOperation({
    summary: 'Download signing certificate/evidence package',
    description:
      'Returns a JSON evidence package containing envelope metadata, recipient list with completion times, IP addresses, and audit trail for legal evidence.',
  })
  @ApiParam({ name: 'id', description: 'Envelope UUID', type: String })
  @ApiResponse({ status: 200, description: 'Evidence package JSON' })
  async downloadCertificate(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.generateCertificate(tenantId, id);
  }
}
