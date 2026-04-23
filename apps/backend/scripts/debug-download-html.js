const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const fs = require('fs');
const p = new PrismaClient();

function decryptSignatureData(encryptedStr) {
  const secret =
    process.env.SIGNATURE_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'default-dev-key-change-in-production';
  const key = crypto.createHash('sha256').update(secret).digest();
  const [ivB64, tagB64, ciphertext] = encryptedStr.split(':');
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(ciphertext, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

(async () => {
  const env = await p.envelope.findFirst({
    where: { status: 'COMPLETED' },
    orderBy: { updatedAt: 'desc' },
    include: {
      documents: {
        include: {
          sourceAsset: true,
          templateVersion: { select: { id: true, builderHtml: true } },
        },
      },
    },
  });

  if (!env) {
    console.log('No completed envelope');
    await p.$disconnect();
    return;
  }

  const doc = env.documents[0];
  const builderHtml = doc.templateVersion?.builderHtml;

  if (!builderHtml) {
    console.log('No builder HTML');
    await p.$disconnect();
    return;
  }

  // Extract body content (same logic as buildSignedHtml)
  const bodyMatch = builderHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  const bodyContent = bodyMatch ? bodyMatch[1] : 'NO_BODY_MATCH';

  console.log('Full HTML length:', builderHtml.length);
  console.log('Body content length:', bodyContent.length);
  console.log('Body content first 300:', bodyContent.substring(0, 300));
  console.log('Body content last 200:', bodyContent.substring(bodyContent.length - 200));

  // Check styles
  const styleBlocks = [];
  const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let m;
  while ((m = styleRegex.exec(builderHtml)) !== null) {
    styleBlocks.push(m[1]);
  }
  console.log(
    '\nExtracted style blocks:',
    styleBlocks.length,
    'total len:',
    styleBlocks.join('').length,
  );

  // Check signature artifact
  const fvs = await p.fieldValue.findMany({ where: { envelopeDocumentId: doc.id } });
  for (const fv of fvs) {
    if (fv.signatureArtifactId) {
      const artifact = await p.signatureArtifact.findUnique({
        where: { id: fv.signatureArtifactId },
      });
      if (artifact?.imageData) {
        try {
          const decrypted = decryptSignatureData(artifact.imageData);
          console.log('\nSignature artifact decrypted:', decrypted.length, 'chars');
          console.log('Starts with:', decrypted.substring(0, 80));
          console.log('Contains single quotes:', decrypted.includes("'"));
          console.log('Contains double quotes:', decrypted.includes('"'));
        } catch (e) {
          console.log('DECRYPT FAILED:', e.message);
        }
      }
    }
  }

  // Write out what the download HTML would look like (for debugging in browser)
  const linkTags = [];
  const linkRegex = /<link[^>]*rel=["']stylesheet["'][^>]*>/gi;
  let lm;
  while ((lm = linkRegex.exec(builderHtml)) !== null) linkTags.push(lm[0]);
  const preconnectRegex = /<link[^>]*rel=["']preconnect["'][^>]*>/gi;
  while ((lm = preconnectRegex.exec(builderHtml)) !== null) linkTags.push(lm[0]);

  const testHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Debug</title>
${linkTags.join('\n')}
<style>
${styleBlocks.join('\n')}
@page { size: 612px 792px; margin: 0; }
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; width: 612px; background: #fff; }
.doc-wrapper { position: relative; width: 612px; min-height: 1584px; outline: 1px solid red; }
.doc-content { width: 612px; padding: 32px; font-size: 0.875rem; line-height: 1.25rem; color: #1f2937; }
/* page 2 marker */
.page2-marker { position: absolute; left: 0; top: 792px; width: 612px; height: 1px; background: blue; z-index: 100; }
/* signature overlay debug */
.sig-overlay { position: absolute; border: 2px solid red; z-index: 20; }
</style>
</head>
<body>
<div class="doc-wrapper">
  <div class="doc-content">${bodyContent}</div>
  <div class="page2-marker"></div>
  ${fvs
    .map((fv) => {
      const page = fv.pageNumber || 1;
      const left = (fv.normalizedX * 612).toFixed(2);
      const top = ((page - 1) * 792 + fv.normalizedY * 792).toFixed(2);
      const w = (fv.normalizedWidth * 612).toFixed(2);
      const h = (fv.normalizedHeight * 792).toFixed(2);
      return (
        '<div class="sig-overlay" style="left:' +
        left +
        'px;top:' +
        top +
        'px;width:' +
        w +
        'px;height:' +
        h +
        'px;">[SIG page=' +
        page +
        ' nY=' +
        fv.normalizedY +
        ']</div>'
      );
    })
    .join('\n  ')}
</div>
</body>
</html>`;

  fs.writeFileSync('scripts/debug-download.html', testHtml);
  console.log('\nWrote debug-download.html');

  await p.$disconnect();
})();
