// One-time script: backfill EnvelopeDocument for envelopes that have a
// templateId but no attached documents.
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function main() {
  const envelopeId = process.argv[2]; // optional: target a single envelope

  const where = {
    templateId: { not: null },
    documents: { none: {} },
    ...(envelopeId ? { id: envelopeId } : {}),
  };

  const envelopes = await prisma.envelope.findMany({
    where,
    select: { id: true, templateId: true },
  });

  console.log(`Found ${envelopes.length} envelope(s) missing documents.`);

  for (const envelope of envelopes) {
    const tv = await prisma.templateVersion.findFirst({
      where: { templateId: envelope.templateId, documentAssetId: { not: null } },
      orderBy: [{ isPublished: 'desc' }, { version: 'desc' }],
    });

    if (!tv || !tv.documentAssetId) {
      console.log(`  [SKIP] Envelope ${envelope.id}: template has no document asset.`);
      continue;
    }

    const doc = await prisma.envelopeDocument.create({
      data: {
        envelopeId: envelope.id,
        templateVersionId: tv.id,
        sourceAssetId: tv.documentAssetId,
        orderIndex: 0,
      },
    });
    console.log(`  [FIXED] Envelope ${envelope.id} -> EnvelopeDocument ${doc.id}`);
  }

  await prisma.$disconnect();
  console.log('Done.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
