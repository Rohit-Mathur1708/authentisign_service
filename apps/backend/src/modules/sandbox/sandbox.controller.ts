import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { SandboxService } from './sandbox.service';
import { CurrentUser } from '../../common/decorators';

@ApiTags('Sandbox')
@ApiHeader({ name: 'x-api-key', description: 'Sandbox API Key (prefix: sdsk_)', required: true })
@Controller('sandbox')
export class SandboxController {
  constructor(private readonly sandboxService: SandboxService) {}

  @Get('info')
  @ApiOperation({ summary: 'Get sandbox environment info and limits' })
  getInfo(@CurrentUser() user: any) {
    this.sandboxService.validateSandboxAccess(user);
    return this.sandboxService.getInfo(user.tenantId);
  }

  @Get('envelopes')
  @ApiOperation({ summary: 'List test envelopes (sandbox only)' })
  listTestEnvelopes(@CurrentUser() user: any) {
    this.sandboxService.validateSandboxAccess(user);
    return this.sandboxService.getTestEnvelopes();
  }

  @Post('envelopes')
  @ApiOperation({ summary: 'Create a test envelope (sandbox only)' })
  createTestEnvelope(
    @CurrentUser() user: any,
    @Body() body: { subject: string; message?: string },
  ) {
    this.sandboxService.validateSandboxAccess(user);
    return this.sandboxService.createTestEnvelope(body);
  }

  @Post('envelopes/:id/send')
  @ApiOperation({ summary: 'Send a test envelope (sandbox only)' })
  sendTestEnvelope(@CurrentUser() user: any, @Param('id') id: string) {
    this.sandboxService.validateSandboxAccess(user);
    return this.sandboxService.sendTestEnvelope(id);
  }

  @Post('webhooks/test')
  @ApiOperation({ summary: 'Test webhook delivery (sandbox only)' })
  testWebhook(@CurrentUser() user: any, @Body() body: { url: string; event: string }) {
    this.sandboxService.validateSandboxAccess(user);
    return this.sandboxService.testWebhook(body.url, body.event);
  }
}
