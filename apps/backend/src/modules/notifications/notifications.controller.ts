import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId } from '../../common/decorators';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('logs')
  @ApiOperation({ summary: 'Get notification logs' })
  findAllLogs(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.notificationsService.findAllLogs(tenantId, query);
  }
}
