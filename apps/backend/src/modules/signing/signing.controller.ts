import { Controller, Get, Post, Body, Param, Headers, Ip, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SigningService } from './signing.service';
import { SubmitFieldValuesDto } from './dto/submit-field-values.dto';
import { CompleteSigningDto } from './dto/complete-signing.dto';
import { SignerRoute } from '../../common/decorators';

@ApiTags('Signing')
@Controller('signing')
export class SigningController {
  constructor(private readonly signingService: SigningService) {}

  @Get('session/:token')
  @SignerRoute()
  @ApiOperation({
    summary: 'Get signing session details for a signer',
    description:
      'Returns the envelope details, fields assigned to this recipient, and document metadata. The token is extracted from the signing invite email link. VARIABLE fields are returned with `readOnly: true` and a prefilled `defaultValue`.',
  })
  @ApiParam({ name: 'token', description: 'JWT signing token from invitation email', type: String })
  @ApiResponse({
    status: 200,
    description: 'Signing session loaded successfully',
    schema: {
      example: {
        recipient: {
          id: 'uuid',
          name: 'Jane Doe',
          email: 'jane@example.com',
          recipientType: 'SIGNER',
          recipientRole: 'signer_1',
          status: 'SENT',
        },
        envelope: {
          id: 'uuid',
          subject: 'Please sign this NDA',
          message: 'Review and sign',
          status: 'SENT',
        },
        documents: [
          {
            id: 'uuid',
            originalFileName: 'nda.pdf',
            pageCount: 3,
            downloadUrl: '/api/v1/document-assets/uuid/content?token=...',
          },
        ],
        fields: [
          {
            id: 'uuid',
            fieldType: 'SIGNATURE',
            label: 'Signature',
            pageNumber: 1,
            x: 100,
            y: 500,
            width: 200,
            height: 50,
            normalizedX: 0.15,
            normalizedY: 0.65,
            normalizedWidth: 0.29,
            normalizedHeight: 0.07,
            required: true,
            readOnly: false,
            value: null,
          },
          {
            id: 'uuid',
            fieldType: 'VARIABLE',
            label: 'Employee Name',
            pageNumber: 1,
            normalizedX: 0.15,
            normalizedY: 0.8,
            normalizedWidth: 0.2,
            normalizedHeight: 0.035,
            required: false,
            readOnly: true,
            defaultValue: 'Jane Smith',
            value: null,
          },
        ],
        tokenExpiresAt: '2026-04-09T10:00:00.000Z',
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired signing token' })
  getSession(@Param('token') token: string) {
    return this.signingService.getSigningSession(token);
  }

  @Get('redirect/:token')
  @SignerRoute()
  @ApiOperation({
    summary: 'Resolve a tenant-domain signing redirect token into hosted signing metadata',
    description:
      'Used when a tenant routes signers through their own domain. Returns the hosted signing URL and metadata.',
  })
  @ApiParam({
    name: 'token',
    description: 'Redirect token from tenant-domain signing link',
    type: String,
  })
  @ApiResponse({ status: 200, description: 'Redirect token resolved successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired redirect token' })
  resolveRedirect(@Param('token') token: string) {
    return this.signingService.resolveRedirect(token);
  }

  @Post('session/:token/start')
  @SignerRoute()
  @ApiOperation({
    summary: 'Start a signing session',
    description:
      'Records the IP address and user-agent when a signer opens the document. Creates a session ID needed for subsequent field submission.',
  })
  @ApiParam({ name: 'token', description: 'JWT signing token', type: String })
  @ApiResponse({
    status: 201,
    description: 'Session started',
    schema: { example: { sessionId: 'uuid', startedAt: '2026-04-06T10:00:00.000Z' } },
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired signing token' })
  startSession(
    @Param('token') token: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.signingService.startSession(token, ip, userAgent);
  }

  @Post('session/:token/:sessionId/fields')
  @SignerRoute()
  @ApiOperation({
    summary: 'Submit field values for signing',
    description:
      'Submit values for one or more fields. For SIGNATURE/INITIALS fields, provide a Base64 PNG data URL in `signatureData`. Can be called multiple times before completing.',
  })
  @ApiParam({ name: 'token', description: 'JWT signing token', type: String })
  @ApiParam({ name: 'sessionId', description: 'Session ID returned by POST /start', type: String })
  @ApiResponse({ status: 201, description: 'Field values saved successfully' })
  @ApiResponse({ status: 400, description: 'Validation error or invalid field values' })
  @ApiResponse({ status: 401, description: 'Invalid or expired signing token' })
  submitFieldValues(
    @Param('token') token: string,
    @Param('sessionId') sessionId: string,
    @Body() dto: SubmitFieldValuesDto,
  ) {
    return this.signingService.submitFieldValues(token, sessionId, dto);
  }

  @Post('session/:token/:sessionId/complete')
  @SignerRoute()
  @ApiOperation({
    summary: 'Complete a signing session',
    description:
      'Finalizes the signing session. All required fields must have been submitted via the /fields endpoint first. Triggers next-recipient notifications and envelope completion checks.',
  })
  @ApiParam({ name: 'token', description: 'JWT signing token', type: String })
  @ApiParam({ name: 'sessionId', description: 'Session ID from POST /start', type: String })
  @ApiResponse({
    status: 201,
    description: 'Signing completed',
    schema: {
      example: {
        recipient: { id: 'uuid', status: 'COMPLETED', completedAt: '2026-04-06T10:45:00.000Z' },
        envelopeStatus: 'COMPLETED',
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Required fields not submitted' })
  @ApiResponse({ status: 401, description: 'Invalid or expired signing token' })
  completeSession(
    @Param('token') token: string,
    @Param('sessionId') sessionId: string,
    @Body() dto: CompleteSigningDto,
  ) {
    return this.signingService.completeSession(token, sessionId);
  }

  @Post('session/:token/approve')
  @SignerRoute()
  @ApiOperation({
    summary: 'Submit approval decision (for APPROVER recipients)',
    description:
      'Used by APPROVER recipients to approve or reject the envelope. If rejected, the envelope is voided.',
  })
  @ApiParam({ name: 'token', description: 'JWT signing token for the approver', type: String })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['decision'],
      properties: {
        decision: {
          type: 'string',
          enum: ['APPROVED', 'REJECTED'],
          example: 'APPROVED',
          description: 'Approval decision',
        },
        comment: {
          type: 'string',
          example: 'Reviewed and approved. Looks good.',
          description: 'Optional comment for the decision',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Approval decision submitted' })
  @ApiResponse({ status: 400, description: 'Invalid decision value' })
  @ApiResponse({ status: 401, description: 'Invalid or expired signing token' })
  submitApproval(
    @Param('token') token: string,
    @Body() body: { decision: 'APPROVED' | 'REJECTED'; comment?: string },
  ) {
    return this.signingService.submitApproval(token, body.decision, body.comment);
  }

  @Post('session/:token/decline')
  @SignerRoute()
  @ApiOperation({
    summary: 'Decline signing',
    description:
      'Allows the signer to refuse to sign the document. Records the decline reason and voids the envelope.',
  })
  @ApiParam({ name: 'token', description: 'JWT signing token', type: String })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          example: 'I do not agree with the terms of this document.',
          description: 'Optional reason for declining',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Signing declined successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired signing token' })
  declineSigning(@Param('token') token: string, @Body() body: { reason?: string }) {
    return this.signingService.declineSigning(token, body.reason);
  }

  @Get('session/:token/signature-config')
  @SignerRoute()
  @ApiOperation({
    summary: 'Get signature configuration for the signing modal',
    description:
      'Returns the available signature methods (typed, drawn, upload), font options, size limits, and tenant branding. Called when the signer opens a signature field.',
  })
  @ApiParam({ name: 'token', description: 'JWT signing token from invitation email', type: String })
  @ApiResponse({
    status: 200,
    description: 'Signature configuration loaded',
    schema: {
      example: {
        signerName: 'Jane Doe',
        signerEmail: 'jane@example.com',
        fieldTypes: ['SIGNATURE', 'INITIALS'],
        methods: {
          typed: {
            enabled: true,
            fonts: [{ name: 'Great Vibes', family: "'Great Vibes', cursive", url: 'Great+Vibes' }],
          },
          drawn: { enabled: true },
          upload: { enabled: true, maxSizeKB: 200, acceptedTypes: ['image/png', 'image/jpeg'] },
        },
        branding: { primaryColor: '#6366f1', logoUrl: null, companyName: 'Acme Corp' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired signing token' })
  getSignatureConfig(@Param('token') token: string) {
    return this.signingService.getSignatureConfig(token);
  }
}
