import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ApiKeyGuard } from './common/guards/api-key.guard';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { LoggerModule } from 'nestjs-pino';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { UsersModule } from './modules/users/users.module';
import { RolesModule } from './modules/roles/roles.module';
import { TemplatesModule } from './modules/templates/templates.module';
import { DocumentAssetsModule } from './modules/document-assets/document-assets.module';
import { EnvelopesModule } from './modules/envelopes/envelopes.module';
import { RecipientsModule } from './modules/recipients/recipients.module';
import { SigningModule } from './modules/signing/signing.module';
import { AuditModule } from './modules/audit/audit.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { ApiKeysModule } from './modules/api-keys/api-keys.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { StorageModule } from './modules/storage/storage.module';
import { ReportsModule } from './modules/reports/reports.module';
import { EmbedModule } from './modules/embed/embed.module';
import { MfaModule } from './modules/mfa/mfa.module';
import { SuperAdminModule } from './modules/super-admin/super-admin.module';
import { EmailTemplatesModule } from './modules/email-templates/email-templates.module';
import { DocumentImportModule } from './modules/document-import/document-import.module';
import { BillingModule } from './modules/billing/billing.module';
import { SandboxModule } from './modules/sandbox/sandbox.module';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { configValidationSchema } from './config/config.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: configValidationSchema,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { colorize: true } }
            : undefined,
        autoLogging: true,
        redact: ['req.headers.authorization', 'req.headers.cookie'],
      },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.THROTTLE_TTL || '60', 10) * 1000,
        limit: parseInt(process.env.THROTTLE_LIMIT || '100', 10),
      },
    ]),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    PrismaModule,
    HealthModule,
    AuthModule,
    TenantsModule,
    UsersModule,
    RolesModule,
    TemplatesModule,
    DocumentAssetsModule,
    EnvelopesModule,
    RecipientsModule,
    SigningModule,
    AuditModule,
    WebhooksModule,
    ApiKeysModule,
    NotificationsModule,
    StorageModule,
    ReportsModule,
    EmbedModule,
    MfaModule,
    SuperAdminModule,
    EmailTemplatesModule,
    DocumentImportModule,
    BillingModule,
    SandboxModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ApiKeyGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
