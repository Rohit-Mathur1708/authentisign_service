import { Controller, Post, Get, Delete, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { MfaService } from './mfa.service';
import { EnrollMfaDto, VerifyMfaDto } from './dto/mfa.dto';
import { CurrentUser } from '../../common/decorators';

@ApiTags('MFA')
@ApiBearerAuth()
@Controller('mfa')
export class MfaController {
  constructor(private readonly mfaService: MfaService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get MFA enrollment status' })
  async getStatus(@CurrentUser() user: any) {
    return this.mfaService.getStatus(user.sub);
  }

  @Post('enroll')
  @ApiOperation({ summary: 'Start MFA enrollment' })
  @ApiResponse({ status: 201, description: 'MFA enrollment started' })
  async enroll(@CurrentUser() user: any, @Body() dto: EnrollMfaDto) {
    return this.mfaService.enroll(user.sub, dto.method);
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify MFA enrollment with code' })
  @ApiResponse({ status: 200, description: 'MFA verified and enabled' })
  async verify(@CurrentUser() user: any, @Body() dto: VerifyMfaDto) {
    return this.mfaService.verify(user.sub, dto.enrollmentId, dto.code);
  }

  @Delete('disable')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Disable MFA for current user' })
  async disable(@CurrentUser() user: any) {
    return this.mfaService.disable(user.sub);
  }
}
