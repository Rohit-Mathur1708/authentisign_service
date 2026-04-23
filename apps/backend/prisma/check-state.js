const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const env = await p.envelope.findUnique({ where: { id: '46e36e56-f908-4cdf-846b-cb81cedb9dd0' } });
  console.log('Envelope status:', env?.status);

  const rec = await p.envelopeRecipient.findFirst({ where: { envelopeId: '46e36e56-f908-4cdf-846b-cb81cedb9dd0' } });
  console.log('Recipient status:', rec?.status);
  console.log('Token prefix:', rec?.accessToken?.substring(0, 30));
  console.log('Token expires:', rec?.tokenExpiresAt);

  const sessions = await p.signingSession.findMany({ where: { recipientId: rec?.id } });
  console.log('Sessions:', sessions.length);
  for (const s of sessions) {
    console.log('  Session:', s.id, 'completed:', s.completedAt);
  }

  const fvs = await p.fieldValue.count({ where: { recipientId: rec?.id } });
  console.log('Field values:', fvs);

  const sigs = await p.signatureArtifact.findMany({
    where: { session: { recipientId: rec?.id } },
  });
  console.log('Signature artifacts:', sigs.length);
  for (const s of sigs) {
    console.log('  Sig:', s.id, 'type:', s.type, 'hasImage:', !!s.imageData, 'typedValue:', s.typedValue, 'font:', s.fontFamily);
  }

  await p.$disconnect();
}

main().catch(console.error);
