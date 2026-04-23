const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const templateId = 'ee924fc0-3266-45c5-b035-366d78e0df2b';

  const template = await p.template.findUnique({
    where: { id: templateId },
    include: {
      versions: {
        include: {
          fields: { orderBy: { tabOrder: 'asc' } },
          documentAsset: {
            select: { id: true, originalFileName: true, pageCount: true, pageMeta: true },
          },
        },
      },
    },
  });

  if (!template) {
    console.log('Template not found');
    return;
  }

  console.log(`Template: ${template.name} (${template.status})`);
  const v = template.versions[0];
  console.log(`Version: v${v.version}, mode: ${v.renderingMode}`);
  console.log(`Asset: ${v.documentAsset?.originalFileName} (${v.documentAsset?.pageCount} pages)`);
  console.log(`\nFields (${v.fields.length}):`);
  v.fields.forEach((f) => {
    console.log(
      `  [${f.tabOrder}] ${f.fieldType} "${f.label}" page=${f.pageNumber} ` +
        `nX=${f.normalizedX.toFixed(3)} nY=${f.normalizedY.toFixed(3)} ` +
        `nW=${f.normalizedWidth.toFixed(3)} nH=${f.normalizedHeight.toFixed(3)}`,
    );
  });

  // Show page dimensions
  const pm = v.documentAsset?.pageMeta;
  if (Array.isArray(pm) && pm.length > 0) {
    console.log(`\nPage 1: ${pm[0].width}×${pm[0].height} pts`);
    console.log(`Page ${pm.length}: ${pm[pm.length - 1].width}×${pm[pm.length - 1].height} pts`);
  }
}

main()
  .catch(console.error)
  .finally(() => p.$disconnect());
