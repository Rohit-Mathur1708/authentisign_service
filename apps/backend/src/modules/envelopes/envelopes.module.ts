import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EnvelopesService } from './envelopes.service';
import { EnvelopesController } from './envelopes.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { BillingModule } from '../billing/billing.module';
import { EnvelopeExpirationService } from './envelope-expiration.service';

@Module({
  imports: [JwtModule.register({}), NotificationsModule, BillingModule],
  controllers: [EnvelopesController],
  providers: [EnvelopesService, EnvelopeExpirationService],
  exports: [EnvelopesService],
})
export class EnvelopesModule {}
