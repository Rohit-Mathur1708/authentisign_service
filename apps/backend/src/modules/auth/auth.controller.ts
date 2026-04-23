import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { SendVerificationCodeDto, VerifyCodeDto } from './dto/verification-code.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ValidateMfaLoginDto } from '../mfa/dto/mfa.dto';
import { Public } from '../../common/decorators';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Public()
  @ApiOperation({
    summary: 'Register a new user and create default tenant',
    description:
      'Creates a new user account and a matching tenant (organization). The first registered user becomes the Admin. Returns JWT access and refresh tokens immediately.',
  })
  @ApiResponse({
    status: 201,
    description: 'User registered and tenant created. Tokens included in response.',
    schema: {
      example: {
        user: {
          id: 'uuid',
          email: 'john@example.com',
          firstName: 'John',
          lastName: 'Doe',
          status: 'ACTIVE',
          tenantId: 'uuid',
          roleId: 'uuid',
          createdAt: '2026-04-06T10:00:00.000Z',
        },
        tenant: { id: 'uuid', name: 'john', slug: 'john', status: 'ACTIVE' },
        tokens: { accessToken: 'eyJ...', refreshToken: 'eyJ...' },
      },
    },
  })
  @ApiResponse({ status: 409, description: 'Email already registered' })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login with email and password',
    description:
      'Returns JWT tokens on success. If the tenant has MFA enabled, returns `mfaRequired: true` with a `mfaChallengeToken` instead of tokens. Use the challenge token with `/auth/verify-mfa`.',
  })
  @ApiResponse({
    status: 200,
    description: 'Login successful — returns tokens or MFA challenge',
    schema: {
      example: {
        user: {
          id: 'uuid',
          email: 'john@example.com',
          firstName: 'John',
          lastName: 'Doe',
          tenantId: 'uuid',
        },
        tokens: { accessToken: 'eyJ...', refreshToken: 'eyJ...' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Invalid email or password' })
  @ApiResponse({ status: 429, description: 'Account locked due to too many failed attempts' })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh access token',
    description:
      'Exchange a valid refresh token for a new access token and refresh token pair. Both old tokens are invalidated.',
  })
  @ApiResponse({
    status: 200,
    description: 'New token pair issued',
    schema: { example: { accessToken: 'eyJ...', refreshToken: 'eyJ...' } },
  })
  @ApiResponse({ status: 401, description: 'Refresh token invalid or expired' })
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto.refreshToken);
  }

  @Post('send-code')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a 6-digit verification code to email' })
  @ApiResponse({ status: 200, description: 'Verification code sent' })
  async sendVerificationCode(@Body() dto: SendVerificationCodeDto) {
    return this.authService.sendVerificationCode(dto.email);
  }

  @Post('verify-code')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify the 6-digit code sent to email' })
  @ApiResponse({ status: 200, description: 'Code verified successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired code' })
  async verifyCode(@Body() dto: VerifyCodeDto) {
    return this.authService.verifyCode(dto.email, dto.code);
  }

  @Post('accept-invite')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an invitation and set the account password' })
  @ApiResponse({ status: 200, description: 'Invitation accepted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired invitation link' })
  async acceptInvite(@Body() dto: AcceptInviteDto) {
    return this.authService.acceptInvite(dto);
  }

  @Post('forgot-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a password reset link' })
  @ApiResponse({ status: 200, description: 'Reset link sent if email exists' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using the token from email' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  @Post('verify-mfa')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Complete MFA login with challenge token and code',
    description:
      'Second step of MFA login. Provide the `mfaChallengeToken` from the login response and the 6-digit OTP code. Returns JWT tokens on success.',
  })
  @ApiResponse({
    status: 200,
    description: 'MFA verified — JWT tokens issued',
    schema: { example: { accessToken: 'eyJ...', refreshToken: 'eyJ...' } },
  })
  @ApiResponse({ status: 401, description: 'Invalid or expired MFA code' })
  async verifyMfa(@Body() dto: ValidateMfaLoginDto) {
    return this.authService.verifyMfaLogin(dto.mfaChallengeToken, dto.code);
  }
}
