import { BadRequestException } from '@nestjs/common';

export const DEFAULT_SIGNING_PATH_TEMPLATE = '/sign/{redirectToken}';
const SIGNING_PATH_PLACEHOLDERS = ['redirectToken', 'envelopeId', 'recipientId', 'recipientRole'];

export function normalizeAbsoluteUrl(value?: string | null) {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException(`Invalid URL: ${value}`);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new BadRequestException('Redirect URLs must use http or https');
  }

  parsed.hash = '';
  return parsed.toString().replace(/\/$/, '');
}

export function normalizeOrigin(value?: string | null) {
  const normalized = normalizeAbsoluteUrl(value);
  if (!normalized) {
    return undefined;
  }

  return new URL(normalized).origin;
}

export function validateSigningPathTemplate(value?: string | null) {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  if (!trimmed.startsWith('/')) {
    throw new BadRequestException('Signing redirect path must start with /');
  }

  if (trimmed.startsWith('//') || trimmed.includes('://') || trimmed.includes('..')) {
    throw new BadRequestException('Signing redirect path is invalid');
  }

  if (/\s/.test(trimmed)) {
    throw new BadRequestException('Signing redirect path cannot contain whitespace');
  }

  const placeholders = trimmed.match(/\{([^}]+)\}/g) || [];
  for (const rawPlaceholder of placeholders) {
    const placeholder = rawPlaceholder.slice(1, -1);
    if (!SIGNING_PATH_PLACEHOLDERS.includes(placeholder)) {
      throw new BadRequestException(`Unsupported signing redirect placeholder: ${placeholder}`);
    }
  }

  return trimmed;
}

export function buildTenantSigningLink(params: {
  fallbackBaseUrl: string;
  hostedSigningPath: string;
  tenantBaseUrl?: string | null;
  allowedOrigin?: string | null;
  pathTemplate?: string | null;
  redirectToken: string;
  envelopeId: string;
  recipientId: string;
  recipientRole: string;
}) {
  const fallbackBaseUrl = normalizeAbsoluteUrl(params.fallbackBaseUrl);
  if (!fallbackBaseUrl) {
    throw new BadRequestException('Fallback signing base URL is not configured');
  }

  const tenantBaseUrl = normalizeAbsoluteUrl(params.tenantBaseUrl);
  const allowedOrigin = normalizeOrigin(params.allowedOrigin);

  if (!tenantBaseUrl) {
    return `${fallbackBaseUrl}${params.hostedSigningPath}`;
  }

  if (allowedOrigin && new URL(tenantBaseUrl).origin !== allowedOrigin) {
    throw new BadRequestException(
      'Tenant signing redirect base URL does not match the allowed signing origin',
    );
  }

  const pathTemplate =
    validateSigningPathTemplate(params.pathTemplate) || DEFAULT_SIGNING_PATH_TEMPLATE;
  const substitutions: Record<string, string> = {
    redirectToken: encodeURIComponent(params.redirectToken),
    envelopeId: encodeURIComponent(params.envelopeId),
    recipientId: encodeURIComponent(params.recipientId),
    recipientRole: encodeURIComponent(params.recipientRole),
  };

  const path = pathTemplate.replace(/\{([^}]+)\}/g, (_, key: string) => substitutions[key] ?? '');
  return `${tenantBaseUrl}${path}`;
}

export function buildHostedSigningPath(token: string, basePath = '/sign') {
  return `${basePath.replace(/\/$/, '')}/${encodeURIComponent(token)}`;
}
