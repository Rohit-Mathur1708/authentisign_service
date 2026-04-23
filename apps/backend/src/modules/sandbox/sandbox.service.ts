import { Injectable, ForbiddenException } from '@nestjs/common';

@Injectable()
export class SandboxService {
  /**
   * Validates the request is using a SANDBOX API key.
   * Throws ForbiddenException if a LIVE key is used.
   */
  validateSandboxAccess(user: any): void {
    if (user?.authMethod !== 'api-key') {
      throw new ForbiddenException('Sandbox endpoints require an API key (x-api-key header)');
    }
    if (user?.apiKeyMode !== 'SANDBOX') {
      throw new ForbiddenException(
        'This endpoint only works with SANDBOX API keys. ' +
          'Please use a sandbox key (prefix: sdsk_) instead of a live key.',
      );
    }
  }

  /**
   * Returns test envelope data that mimics the real API but uses mock data.
   */
  getTestEnvelopes() {
    return {
      sandbox: true,
      data: [
        {
          id: 'sandbox-env-001',
          subject: 'Test NDA Agreement',
          status: 'COMPLETED',
          createdAt: new Date().toISOString(),
          recipients: [
            { email: 'test-signer@sandbox.example.com', name: 'Test Signer', status: 'COMPLETED' },
          ],
        },
        {
          id: 'sandbox-env-002',
          subject: 'Test Employment Contract',
          status: 'SENT',
          createdAt: new Date().toISOString(),
          recipients: [
            { email: 'test-signer2@sandbox.example.com', name: 'Test Signer 2', status: 'PENDING' },
          ],
        },
      ],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    };
  }

  /**
   * Creates a mock envelope with sandbox data.
   */
  createTestEnvelope(data: { subject: string; message?: string }) {
    return {
      sandbox: true,
      id: `sandbox-env-${Date.now()}`,
      subject: data.subject,
      message: data.message || 'Sandbox test envelope',
      status: 'DRAFT',
      createdAt: new Date().toISOString(),
      note: 'This is a sandbox envelope. No actual documents or signing workflows are created.',
    };
  }

  /**
   * Sends a mock envelope in sandbox mode.
   */
  sendTestEnvelope(envelopeId: string) {
    return {
      sandbox: true,
      id: envelopeId,
      status: 'SENT',
      sentAt: new Date().toISOString(),
      note: 'Sandbox envelope sent. No real emails are dispatched.',
    };
  }

  /**
   * Tests webhook delivery in sandbox mode.
   */
  testWebhook(url: string, event: string) {
    return {
      sandbox: true,
      delivered: true,
      url,
      event,
      payload: {
        event,
        data: {
          envelopeId: 'sandbox-env-test',
          status: 'COMPLETED',
          timestamp: new Date().toISOString(),
        },
      },
      note: 'Sandbox webhook test. Payload was generated but NOT actually sent to the URL.',
    };
  }

  /**
   * Returns sandbox API info and status.
   */
  getInfo(tenantId: string) {
    return {
      sandbox: true,
      tenantId,
      status: 'active',
      features: [
        'Test envelopes (create, send, complete)',
        'Mock webhook delivery',
        'API key validation',
        'Rate limiting (same as production)',
      ],
      limits: {
        maxTestEnvelopes: 100,
        maxTestRecipients: 10,
        webhookTestsPerHour: 50,
      },
      note: 'Sandbox mode simulates the full API without creating real documents or sending emails.',
    };
  }
}
