import { Injectable, CanActivate, ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY, IS_SIGNER_ROUTE_KEY } from '../decorators';
import { ApiKeysService } from '../../modules/api-keys/api-keys.service';

const API_KEY_HEADER = 'x-api-key';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly logger = new Logger(ApiKeyGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeysService: ApiKeysService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const isSignerRoute = this.reflector.getAllAndOverride<boolean>(IS_SIGNER_ROUTE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isSignerRoute) return true;

    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers[API_KEY_HEADER];

    if (!apiKey || typeof apiKey !== 'string') {
      // No API key header — fall through to JWT guard
      return true;
    }

    const validatedKey = await this.apiKeysService.validateKey(apiKey);
    if (!validatedKey) {
      // Invalid API key — let JWT guard handle authentication
      return true;
    }

    // API key is valid — attach user-like object to request so JWT guard can skip
    request.user = {
      tenantId: validatedKey.tenantId,
      authMethod: 'api-key',
      apiKeyId: validatedKey.id,
      apiKeyName: validatedKey.name,
      apiKeyMode: validatedKey.mode,
      permissions: ['*'], // API keys get full permissions
    };

    this.logger.debug(
      `API key authenticated: ${validatedKey.keyPrefix}*** for tenant ${validatedKey.tenantId}`,
    );
    return true;
  }
}
