import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse } from '@nestjs/swagger';
import { RecipientsService } from './recipients.service';
import { CurrentTenantId } from '../../common/decorators';

@ApiTags('Recipients')
@ApiBearerAuth()
@Controller('recipients')
export class RecipientsController {
  constructor(private readonly recipientsService: RecipientsService) {}

  @Get('envelope/:envelopeId')
  @ApiOperation({
    summary: 'Get all recipients for an envelope',
    description:
      'Returns all recipients with their signing status, routing order, and completion timestamps.',
  })
  @ApiParam({ name: 'envelopeId', description: 'Envelope UUID', type: String })
  @ApiResponse({
    status: 200,
    description: 'List of recipients',
    schema: {
      example: [
        {
          id: 'uuid',
          name: 'Jane Doe',
          email: 'jane@example.com',
          recipientType: 'SIGNER',
          recipientRole: 'signer_1',
          routingOrder: 1,
          status: 'COMPLETED',
          completedAt: '2026-04-06T10:45:00.000Z',
        },
        {
          id: 'uuid',
          name: 'Bob Manager',
          email: 'bob@example.com',
          recipientType: 'APPROVER',
          recipientRole: 'approver_1',
          routingOrder: 2,
          status: 'SENT',
        },
      ],
    },
  })
  findByEnvelope(@CurrentTenantId() tenantId: string, @Param('envelopeId') envelopeId: string) {
    return this.recipientsService.findByEnvelope(tenantId, envelopeId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get recipient by ID' })
  @ApiParam({ name: 'id', description: 'Recipient UUID', type: String })
  @ApiResponse({ status: 200, description: 'Recipient details' })
  @ApiResponse({ status: 404, description: 'Recipient not found' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.recipientsService.findById(tenantId, id);
  }
}
