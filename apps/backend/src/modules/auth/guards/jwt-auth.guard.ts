import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY, IS_SIGNER_ROUTE_KEY } from '../../../common/decorators';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const isSignerRoute = this.reflector.getAllAndOverride<boolean>(IS_SIGNER_ROUTE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isSignerRoute) {
      return true; // signer routes use their own token validation
    }

    // Skip JWT validation if API key already authenticated
    const request = context.switchToHttp().getRequest();
    if (request.user?.authMethod === 'api-key') {
      return true;
    }

    return super.canActivate(context);
  }
}
