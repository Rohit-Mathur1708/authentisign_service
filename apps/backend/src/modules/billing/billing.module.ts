import { Module } from '@nestjs/common';
import { BillingService } from './billing.service';
import { BillingController } from './billing.controller';
import { QuotaService } from './quota.service';
import { StripeService } from './stripe.service';
import { ApiKeysModule } from '../api-keys/api-keys.module';

@Module({
  imports: [ApiKeysModule],
  controllers: [BillingController],
  providers: [BillingService, QuotaService, StripeService],
  exports: [BillingService, QuotaService, StripeService],
})
export class BillingModule {}
