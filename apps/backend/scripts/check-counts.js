const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const counts = {
    tenants: await p.tenant.count(),
    branding: await p.tenantBranding.count(),
    roles: await p.role.count(),
    permissions: await p.permission.count(),
    rolePermissions: await p.rolePermission.count(),
    users: await p.user.count(),
    memberships: await p.userTenantMembership.count(),
    documentAssets: await p.documentAsset.count(),
    templates: await p.template.count(),
    templateVersions: await p.templateVersion.count(),
    templateFields: await p.templateField.count(),
    envelopes: await p.envelope.count(),
    envelopeDocuments: await p.envelopeDocument.count(),
    envelopeRecipients: await p.envelopeRecipient.count(),
    signingSessions: await p.signingSession.count(),
    auditEvents: await p.auditEvent.count(),
    webhookSubs: await p.webhookSubscription.count(),
    apiKeys: await p.apiKey.count(),
    notificationLogs: await p.notificationLog.count(),
  };
  console.log(JSON.stringify(counts, null, 2));
  await p.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
