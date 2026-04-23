import { plainToInstance } from 'class-transformer';
import { IsString, IsNumber, IsOptional, validateSync, IsIn } from 'class-validator';

class EnvironmentVariables {
  @IsOptional()
  @IsString()
  NODE_ENV?: string = 'development';

  @IsOptional()
  @IsNumber()
  PORT?: number = 3001;

  @IsOptional()
  @IsString()
  API_PREFIX?: string = '/api';

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string = 'http://localhost:5173';

  @IsString()
  DATABASE_URL!: string;

  @IsOptional()
  @IsString()
  REDIS_HOST?: string = 'localhost';

  @IsOptional()
  @IsNumber()
  REDIS_PORT?: number = 6379;

  @IsString()
  JWT_SECRET!: string;

  @IsOptional()
  @IsString()
  JWT_EXPIRATION?: string = '15m';

  @IsString()
  JWT_REFRESH_SECRET!: string;

  @IsOptional()
  @IsString()
  JWT_REFRESH_EXPIRATION?: string = '7d';

  @IsOptional()
  @IsString()
  @IsIn(['local', 's3'])
  STORAGE_DRIVER?: string = 'local';

  @IsOptional()
  @IsString()
  STORAGE_LOCAL_PATH?: string = './storage';

  @IsString()
  SIGNER_TOKEN_SECRET!: string;

  @IsOptional()
  @IsString()
  SIGNER_TOKEN_EXPIRATION?: string = '72h';

  @IsOptional()
  @IsString()
  SENDGRID_API_KEY?: string;

  @IsOptional()
  @IsString()
  SENDGRID_FROM_EMAIL?: string;

  @IsOptional()
  @IsString()
  SENDGRID_FROM_NAME?: string;

  @IsOptional()
  @IsString()
  APP_WEB_URL?: string;

  @IsOptional()
  @IsString()
  LOG_LEVEL?: string = 'info';

  @IsOptional()
  @IsString()
  STRIPE_SECRET_KEY?: string;

  @IsOptional()
  @IsString()
  STRIPE_WEBHOOK_SECRET?: string;
}

export function configValidationSchema(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(
      `Config validation failed:\n${errors.map((e) => Object.values(e.constraints || {}).join(', ')).join('\n')}`,
    );
  }

  return validatedConfig;
}
