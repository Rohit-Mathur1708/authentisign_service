import { Controller, Get, Post, Body, Param, Headers, Ip, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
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
  @ApiOperation({ summary: 'Get signing session details for a signer' })
  getSession(@Param('token') token: string) {
    return this.signingService.getSigningSession(token);
  }

  @Post('session/:token/start')
  @SignerRoute()
  @ApiOperation({ summary: 'Start a signing session' })
  startSession(
    @Param('token') token: string,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.signingService.startSession(token, ip, userAgent);
  }

  @Post('session/:token/:sessionId/fields')
  @SignerRoute()
  @ApiOperation({ summary: 'Submit field values for signing' })
  submitFieldValues(
    @Param('token') token: string,
    @Param('sessionId') sessionId: string,
    @Body() dto: SubmitFieldValuesDto,
  ) {
    return this.signingService.submitFieldValues(token, sessionId, dto);
  }

  @Post('session/:token/:sessionId/complete')
  @SignerRoute()
  @ApiOperation({ summary: 'Complete a signing session' })
  completeSession(
    @Param('token') token: string,
    @Param('sessionId') sessionId: string,
    @Body() dto: CompleteSigningDto,
  ) {
    return this.signingService.completeSession(token, sessionId);
  }
}
