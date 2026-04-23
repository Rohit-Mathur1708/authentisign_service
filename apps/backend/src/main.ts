import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import { Logger } from 'nestjs-pino';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true, rawBody: true });
  const config = app.get(ConfigService);
  const logger = app.get(Logger);

  app.useLogger(logger);
  app.use(
    helmet({
      contentSecurityPolicy: false, // We set CSP per-route for embed
      crossOriginEmbedderPolicy: false, // Allow cross-origin embedding
      frameguard: false, // Controlled per-route via CSP frame-ancestors
    }),
  );

  const corsOrigins = config.get<string>('CORS_ORIGINS', 'http://localhost:5173');
  app.enableCors({
    origin: corsOrigins.split(',').map((o) => o.trim()),
    credentials: true,
  });

  const apiPrefix = config.get<string>('API_PREFIX', '/api');
  app.setGlobalPrefix(apiPrefix);

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Authentisign API')
    .setDescription(
      'Enterprise multi-tenant e-signature platform.\n\n' +
        '**Getting started:**\n' +
        '1. `POST /auth/register` — create an account\n' +
        '2. `POST /auth/login` — get a JWT access token\n' +
        '3. Click **Authorize** above and paste `Bearer <accessToken>`\n' +
        '4. All authenticated endpoints are now available\n\n' +
        '**Service-to-service:** use the `X-API-Key` header with a key from `POST /api-keys`.\n\n' +
        'All routes are prefixed with `/api/v1`.',
    )
    .setVersion('1.0')
    .addServer('http://localhost:3001', 'Local Development')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'JWT access token from POST /auth/login or /auth/register',
    })
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-API-Key',
        in: 'header',
        description: 'Service-to-service API key (prefix: ask_live_ or ask_sb_)',
      },
      'api-key',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  const port = config.get<number>('PORT', 3001);
  await app.listen(port);
  logger.log(`Authentisign API running on port ${port}`);
  logger.log(`Swagger docs available at http://localhost:${port}/docs`);
}

bootstrap();
