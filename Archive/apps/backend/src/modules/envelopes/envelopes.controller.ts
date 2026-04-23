import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EnvelopesService } from './envelopes.service';
import { CreateEnvelopeDto } from './dto/create-envelope.dto';
import { VoidEnvelopeDto } from './dto/void-envelope.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser, CurrentTenantId } from '../../common/decorators';

@ApiTags('Envelopes')
@ApiBearerAuth()
@Controller('envelopes')
export class EnvelopesController {
  constructor(private readonly envelopesService: EnvelopesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new envelope' })
  create(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateEnvelopeDto,
  ) {
    return this.envelopesService.create(tenantId, user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all envelopes' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.envelopesService.findAll(tenantId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get envelope by ID' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.findById(tenantId, id);
  }

  @Post(':id/send')
  @ApiOperation({ summary: 'Send an envelope to recipients' })
  send(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.send(tenantId, id);
  }

  @Post(':id/void')
  @ApiOperation({ summary: 'Void an envelope' })
  void(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: VoidEnvelopeDto,
  ) {
    return this.envelopesService.void(tenantId, id, dto);
  }

  @Post(':id/remind')
  @ApiOperation({ summary: 'Send reminders to pending recipients' })
  remind(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.remind(tenantId, id);
  }

  @Post(':id/complete')
  @ApiOperation({ summary: 'Mark envelope as completed' })
  complete(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.complete(tenantId, id);
  }

  @Get(':id/timeline')
  @ApiOperation({ summary: 'Get envelope audit timeline' })
  getTimeline(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.envelopesService.getTimeline(tenantId, id);
  }
}
