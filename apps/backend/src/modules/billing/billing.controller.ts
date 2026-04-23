import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Query,
  Req,
  Headers,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { ProcessPaymentDto } from './dto/process-payment.dto';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { CurrentTenantId, CurrentUser, RequirePermissions } from '../../common/decorators';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { Public } from '../../common/decorators';
import { RawBodyRequest } from '@nestjs/common';
import { Request } from 'express';

@ApiTags('Billing')
@ApiBearerAuth()
@Controller('billing')
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(private readonly billingService: BillingService) {}

  @Get('plans/available')
  @Public()
  @ApiOperation({ summary: 'Get all available plan options' })
  getAvailablePlans() {
    return this.billingService.getAvailablePlans();
  }

  @Get('plan')
  @RequirePermissions('tenant.read')
  @ApiOperation({ summary: 'Get current billing plan and usage' })
  getPlan(@CurrentTenantId() tenantId: string) {
    return this.billingService.getPlan(tenantId);
  }

  @Patch('plan')
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Update billing plan' })
  updatePlan(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.billingService.updatePlan(tenantId, dto, user?.id);
  }

  @Post('payment')
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Process a payment' })
  processPayment(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: ProcessPaymentDto,
  ) {
    return this.billingService.processPayment(tenantId, dto, user?.id);
  }

  @Post('payment/generate-key')
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Process payment and auto-generate a new API key' })
  processPaymentAndGenerateKey(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: ProcessPaymentDto,
  ) {
    return this.billingService.processPaymentAndGenerateKey(tenantId, dto, user?.id);
  }

  @Get('invoices')
  @RequirePermissions('tenant.read')
  @ApiOperation({ summary: 'List billing invoices' })
  getInvoices(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.billingService.getInvoices(tenantId, query);
  }

  @Get('stripe/status')
  @Public()
  @ApiOperation({ summary: 'Check if Stripe is configured' })
  getStripeStatus() {
    return this.billingService.getStripeStatus();
  }

  @Post('checkout')
  @RequirePermissions('tenant.update')
  @ApiOperation({ summary: 'Create a Stripe Checkout session for plan upgrade' })
  createCheckoutSession(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() dto: CreateCheckoutDto,
  ) {
    return this.billingService.createCheckoutSession(tenantId, user, dto);
  }

  @Post('portal')
  @RequirePermissions('tenant.read')
  @ApiOperation({ summary: 'Create a Stripe Customer Portal session' })
  createPortalSession(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() body: { returnUrl?: string },
  ) {
    return this.billingService.createPortalSession(tenantId, user, body.returnUrl);
  }

  @Post('webhooks/stripe')
  @Public()
  @ApiOperation({ summary: 'Handle Stripe webhook events' })
  async handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!req.rawBody) {
      throw new BadRequestException('Missing raw body for webhook verification');
    }
    return this.billingService.handleStripeWebhook(req.rawBody, signature);
  }
}
