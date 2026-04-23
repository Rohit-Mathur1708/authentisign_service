const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  // Find the latest completed envelope
  const env = await p.envelope.findFirst({
    where: { status: 'COMPLETED' },
    orderBy: { updatedAt: 'desc' },
    include: {
      documents: {
        include: {
          sourceAsset: true,
          templateVersion: { select: { id: true } },
        },
      },
    },
  });

  if (!env) {
    console.log('No completed envelope');
    await p.$disconnect();
    return;
  }

  console.log('Envelope:', env.id, '|', env.subject);
  const doc = env.documents[0];
  if (!doc) {
    console.log('No document');
    await p.$disconnect();
    return;
  }

  console.log('Document:', doc.id);
  console.log('storagePath:', doc.sourceAsset?.storagePath);
  console.log('isBuilder:', doc.sourceAsset?.storagePath?.startsWith('builder-placeholder/'));

  // Get field values
  const fvs = await p.fieldValue.findMany({
    where: { envelopeDocumentId: doc.id },
  });

  console.log('\n=== Field Values (' + fvs.length + ') ===');
  for (const fv of fvs) {
    console.log(
      JSON.stringify(
        {
          fieldType: fv.fieldType,
          page: fv.pageNumber,
          nX: fv.normalizedX,
          nY: fv.normalizedY,
          nW: fv.normalizedWidth,
          nH: fv.normalizedHeight,
          x: fv.x,
          y: fv.y,
          w: fv.width,
          h: fv.height,
          value: fv.value ? fv.value.substring(0, 60) : null,
          sigArtifactId: fv.signatureArtifactId,
        },
        null,
        2,
      ),
    );
    console.log('---');
  }

  // Check template version
  if (doc.templateVersion) {
    const tv = await p.templateVersion.findUnique({
      where: { id: doc.templateVersion.id },
      select: { builderHtml: true },
    });
    console.log('\n=== Builder HTML ===');
    console.log('length:', tv?.builderHtml?.length || 0);
    console.log('has <body>:', /<body/i.test(tv?.builderHtml || ''));
    console.log('has <style>:', /<style/i.test(tv?.builderHtml || ''));
    console.log('first 500 chars:', tv?.builderHtml?.substring(0, 500));
  }

  // Also check template fields to compare with field values
  if (doc.templateVersionId) {
    const fields = await p.templateField.findMany({
      where: { templateVersionId: doc.templateVersionId },
      orderBy: [{ pageNumber: 'asc' }, { normalizedY: 'asc' }],
    });
    console.log('\n=== Template Fields (' + fields.length + ') ===');
    for (const f of fields) {
      console.log(
        JSON.stringify(
          {
            id: f.id,
            fieldType: f.fieldType,
            page: f.pageNumber,
            nX: f.normalizedX,
            nY: f.normalizedY,
            nW: f.normalizedWidth,
            nH: f.normalizedHeight,
            recipientRole: f.recipientRole,
          },
          null,
          2,
        ),
      );
      console.log('---');
    }
  }

  await p.$disconnect();
})();
