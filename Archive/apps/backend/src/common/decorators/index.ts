import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

export const TENANT_ID_KEY = 'tenantId';

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.user;
});

export const CurrentTenantId = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.user?.tenantId || request.headers['x-tenant-id'];
});

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const IS_SIGNER_ROUTE_KEY = 'isSignerRoute';
export const SignerRoute = () => SetMetadata(IS_SIGNER_ROUTE_KEY, true);
