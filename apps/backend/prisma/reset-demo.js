const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const envelopeId = '46e36e56-f908-4cdf-846b-cb81cedb9dd0';

  // Reset envelope to SENT
  await p.envelope.update({
    where: { id: envelopeId },
    data: { status: 'SENT', completedAt: null },
  });

  // Reset recipient to SENT
  const rec = await p.envelopeRecipient.findFirst({ where: { envelopeId } });
  await p.envelopeRecipient.update({
    where: { id: rec.id },
    data: { status: 'SENT', completedAt: null, viewedAt: null },
  });

  // Delete old sessions and field values
  await p.fieldValue.deleteMany({ where: { recipientId: rec.id } });
  await p.signatureArtifact.deleteMany({ where: { session: { recipientId: rec.id } } });
  await p.signingSession.deleteMany({ where: { recipientId: rec.id } });

  console.log('Reset complete');
  console.log('Envelope:', envelopeId, '-> SENT');
  console.log('Recipient:', rec.id, '-> SENT');
  console.log('Cleared sessions, field values, and signature artifacts');

  await p.$disconnect();
}

main().catch(console.error);
