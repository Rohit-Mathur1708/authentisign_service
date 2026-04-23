import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { RecipientsService } from './recipients.service';
import { CurrentTenantId } from '../../common/decorators';

@ApiTags('Recipients')
@ApiBearerAuth()
@Controller('recipients')
export class RecipientsController {
  constructor(private readonly recipientsService: RecipientsService) {}

  @Get('envelope/:envelopeId')
  @ApiOperation({ summary: 'Get all recipients for an envelope' })
  findByEnvelope(
    @CurrentTenantId() tenantId: string,
    @Param('envelopeId') envelopeId: string,
  ) {
    return this.recipientsService.findByEnvelope(tenantId, envelopeId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get recipient by ID' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.recipientsService.findById(tenantId, id);
  }
}
