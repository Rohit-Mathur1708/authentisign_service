import { BadRequestException } from '@nestjs/common';
import {
  buildHostedSigningPath,
  buildTenantSigningLink,
  normalizeAbsoluteUrl,
  validateSigningPathTemplate,
} from './signing-redirect.util';

describe('signing-redirect.util', () => {
  it('builds a tenant-domain signing link when configured', () => {
    const result = buildTenantSigningLink({
      fallbackBaseUrl: 'https://authentisign.example.com',
      hostedSigningPath: buildHostedSigningPath('abc123'),
      tenantBaseUrl: 'https://portal.acme.com',
      allowedOrigin: 'https://portal.acme.com',
      pathTemplate: '/esign/envelope/{redirectToken}',
      redirectToken: 'redir_123',
      envelopeId: 'env-1',
      recipientId: 'rec-1',
      recipientRole: 'signer_1',
    });

    expect(result).toBe('https://portal.acme.com/esign/envelope/redir_123');
  });

  it('falls back to the hosted signing path when tenant redirect is absent', () => {
    const result = buildTenantSigningLink({
      fallbackBaseUrl: 'https://authentisign.example.com',
      hostedSigningPath: buildHostedSigningPath('redir_123'),
      redirectToken: 'redir_123',
      envelopeId: 'env-1',
      recipientId: 'rec-1',
      recipientRole: 'signer_1',
    });

    expect(result).toBe('https://authentisign.example.com/sign/redir_123');
  });

  it('rejects malformed redirect paths', () => {
    expect(() => validateSigningPathTemplate('https://evil.com')).toThrow(BadRequestException);
    expect(() => validateSigningPathTemplate('/../../evil')).toThrow(BadRequestException);
  });

  it('rejects cross-origin redirect configuration', () => {
    expect(() =>
      buildTenantSigningLink({
        fallbackBaseUrl: 'https://authentisign.example.com',
        hostedSigningPath: buildHostedSigningPath('abc123'),
        tenantBaseUrl: 'https://portal.acme.com',
        allowedOrigin: 'https://other.acme.com',
        pathTemplate: '/sign/{redirectToken}',
        redirectToken: 'redir_123',
        envelopeId: 'env-1',
        recipientId: 'rec-1',
        recipientRole: 'signer_1',
      }),
    ).toThrow(BadRequestException);
  });

  it('normalizes absolute URLs by trimming trailing slash', () => {
    expect(normalizeAbsoluteUrl('https://portal.acme.com/')).toBe('https://portal.acme.com');
  });
});
