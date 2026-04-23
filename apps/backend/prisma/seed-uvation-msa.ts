/**
 * Seed script: Creates a template from the Uvation MSA PDF (19 pages)
 * with precise field placement matching the signature area on page 19.
 *
 * Usage:
 *   cd apps/backend
 *   npx ts-node prisma/seed-uvation-msa.ts [path-to-pdf]
 *
 * If no path is provided, the script will look for the most recent MSA PDF
 * in the storage directory or prompt for one.
 */

import { PrismaClient, FieldType } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { PDFDocument } from 'pdf-lib';

const prisma = new PrismaClient();

const TENANT_ID = 'db7c2f12-7384-412c-bc03-0fdd6b98cf02';
const TEMPLATE_NAME = 'Uvation Master Services Agreement';

async function main() {
  console.log('='.repeat(60));
  console.log('  Uvation MSA Template Seed');
  console.log('='.repeat(60));
  console.log('');

  // ── 1. Find admin user ──
  const admin = await prisma.user.findFirst({
    where: {
      email: 'admin@demo.com',
      memberships: { some: { tenantId: TENANT_ID } },
    },
  });
  if (!admin) throw new Error('Admin user not found. Run base seed first.');
  console.log(`✅ Admin user: ${admin.email} (${admin.id})`);

  // ── 2. Resolve PDF path ──
  let pdfPath = process.argv[2];
  if (!pdfPath) {
    // Look for existing 19-page MSA PDFs in storage
    const storageDir = path.join(__dirname, '..', 'storage', TENANT_ID, 'documents');
    if (fs.existsSync(storageDir)) {
      const files = fs
        .readdirSync(storageDir)
        .filter((f) => f.endsWith('.pdf'))
        .sort()
        .reverse();
      for (const file of files) {
        const fullPath = path.join(storageDir, file);
        try {
          const buf = fs.readFileSync(fullPath);
          const doc = await PDFDocument.load(buf);
          if (doc.getPageCount() === 19) {
            pdfPath = fullPath;
            console.log(`📄 Found 19-page MSA PDF: ${file}`);
            break;
          }
        } catch {
          /* skip invalid files */
        }
      }
    }

    if (!pdfPath) {
      // Also check the Google Cloud MSA which is 19 pages
      const fallback = path.join(__dirname, '..', 'storage', TENANT_ID, 'documents');
      const allFiles = fs.existsSync(fallback) ? fs.readdirSync(fallback) : [];
      const googleMsa = allFiles.find((f) => f.includes('MSA-Google-Cloud'));
      if (googleMsa) {
        pdfPath = path.join(fallback, googleMsa);
        console.log(`📄 Using fallback PDF: ${googleMsa}`);
      }
    }
  }

  if (!pdfPath || !fs.existsSync(pdfPath)) {
    console.error('\n❌ No PDF found. Please provide a path:');
    console.error('   npx ts-node prisma/seed-uvation-msa.ts /path/to/Uvation-MSA.pdf');
    process.exit(1);
  }

  // ── 3. Read and analyze the PDF ──
  const pdfBuffer = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBuffer);
  const pageCount = pdfDoc.getPageCount();
  const pageMeta: { page: number; width: number; height: number }[] = [];
  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    pageMeta.push({ page: i + 1, width, height });
  }
  console.log(`📄 PDF: ${pageCount} pages, ${pdfBuffer.length} bytes`);
  console.log(`   Page dimensions: ${pageMeta[0]?.width}×${pageMeta[0]?.height} pts`);

  if (pageCount !== 19) {
    console.warn(`⚠️  Expected 19 pages, got ${pageCount}. Field placement may need adjustment.`);
  }

  // ── 4. Save PDF to storage directory ──
  const storageDir = path.join(__dirname, '..', 'storage', TENANT_ID, 'documents');
  fs.mkdirSync(storageDir, { recursive: true });
  const filename = `${Date.now()}-uvation-msa.pdf`;
  const storagePath = `${TENANT_ID}/documents/${filename}`;
  fs.writeFileSync(path.join(storageDir, filename), pdfBuffer);
  console.log(`💾 Saved to: ${storagePath}`);

  // ── 5. Create DocumentAsset record ──
  const checksum = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
  const asset = await prisma.documentAsset.create({
    data: {
      tenantId: TENANT_ID,
      originalFileName: 'Uvation MSA.pdf',
      storagePath,
      mimeType: 'application/pdf',
      fileSize: pdfBuffer.length,
      checksum,
      pageCount,
      pageMeta,
      uploadedById: admin.id,
    },
  });
  console.log(`✅ DocumentAsset: ${asset.id}`);

  // ── 6. Create Template ──
  const template = await prisma.template.create({
    data: {
      tenantId: TENANT_ID,
      name: TEMPLATE_NAME,
      description:
        'Uvation Master Services Agreement — 19-page legal document covering Standard Terms and Conditions, ' +
        'Colocation Services, Cloud/Managed Services, Payment Terms, Termination, Security, Insurance, ' +
        'Indemnity, Confidentiality, Compliance, and SLA. Includes client signature section on final page.',
      status: 'DRAFT',
      createdById: admin.id,
    },
  });
  console.log(`✅ Template: ${template.id}`);

  // ── 7. Create TemplateVersion ──
  const version = await prisma.templateVersion.create({
    data: {
      templateId: template.id,
      version: 1,
      renderingMode: 'PDF_OVERLAY',
      documentAssetId: asset.id,
      changeNote: 'Initial version — Uvation MSA with signature fields on page 19',
    },
  });
  console.log(`✅ TemplateVersion: ${version.id} (v1)`);

  // ── 8. Create TemplateFields ──
  //
  // Page 19 signature area layout (from PDF inspection):
  //
  //   "Client"
  //   "Agreed and Accepted by:"
  //
  //   ┌──────────────────┐          ┌──────────────────────────────┐
  //   │  Enter Signature │          │  aman.prakash@uvation.com    │
  //   └──────────────────┘          └──────────────────────────────┘
  //      Signature                        Email
  //
  //   ┌──────────────────┐          ┌──────────────────────────────┐
  //   │  Synch           │          │  Aman Prakash                │
  //   └──────────────────┘          └──────────────────────────────┘
  //      Organization                     Printed Name
  //
  // The signature section starts roughly at 60% down page 19.
  // Using US Letter dimensions (612×792 pts).
  //
  // Normalized coordinates (0-1 range relative to page dimensions):

  const lastPage = pageCount; // 19
  const pageWidth = pageMeta[lastPage - 1]?.width ?? 612;
  const pageHeight = pageMeta[lastPage - 1]?.height ?? 792;

  // Calculate normalized coordinates based on approximate PDF positions
  // The signature area is in the lower portion of page 19
  // "Client" text is at roughly y=475, "Agreed and Accepted by:" at y=500
  // Signature box is at roughly y=555-595 (left column)
  // Email field is at roughly y=555-575 (right column)
  // Organization is at roughly y=625-645 (left column)
  // Printed Name is at roughly y=625-645 (right column)

  // Left column: x ≈ 55, width ≈ 200
  // Right column: x ≈ 370, width ≈ 240

  const leftX = 55;
  const rightX = 370;
  const leftW = 210;
  const rightW = 240;
  const fieldH = 30;
  const sigH = 45;

  // Vertical positions (in PDF points from top of page)
  const sigY = 555; // Signature field
  const emailY = 555; // Email field (same row as signature)
  const orgY = 640; // Organization field
  const nameY = 640; // Printed Name field (same row as org)

  const fields = [
    // ── Row 1: Signature (left) ──
    {
      templateVersionId: version.id,
      pageNumber: lastPage,
      fieldType: FieldType.SIGNATURE,
      label: 'Signature',
      recipientRole: 'signer_1',
      required: true,
      x: leftX,
      y: sigY,
      width: leftW,
      height: sigH,
      normalizedX: leftX / pageWidth,
      normalizedY: sigY / pageHeight,
      normalizedWidth: leftW / pageWidth,
      normalizedHeight: sigH / pageHeight,
      placeholder: 'Enter Signature',
      tabOrder: 1,
    },
    // ── Row 1: Email (right) ──
    {
      templateVersionId: version.id,
      pageNumber: lastPage,
      fieldType: FieldType.EMAIL,
      label: 'Email',
      recipientRole: 'signer_1',
      required: true,
      x: rightX,
      y: emailY,
      width: rightW,
      height: fieldH,
      normalizedX: rightX / pageWidth,
      normalizedY: emailY / pageHeight,
      normalizedWidth: rightW / pageWidth,
      normalizedHeight: fieldH / pageHeight,
      placeholder: 'Enter email address',
      tabOrder: 2,
    },
    // ── Row 2: Organization (left) ──
    {
      templateVersionId: version.id,
      pageNumber: lastPage,
      fieldType: FieldType.COMPANY,
      label: 'Organization',
      recipientRole: 'signer_1',
      required: true,
      x: leftX,
      y: orgY,
      width: leftW,
      height: fieldH,
      normalizedX: leftX / pageWidth,
      normalizedY: orgY / pageHeight,
      normalizedWidth: leftW / pageWidth,
      normalizedHeight: fieldH / pageHeight,
      placeholder: 'Enter organization name',
      tabOrder: 3,
    },
    // ── Row 2: Printed Name (right) ──
    {
      templateVersionId: version.id,
      pageNumber: lastPage,
      fieldType: FieldType.FULL_NAME,
      label: 'Printed Name',
      recipientRole: 'signer_1',
      required: true,
      x: rightX,
      y: nameY,
      width: rightW,
      height: fieldH,
      normalizedX: rightX / pageWidth,
      normalizedY: nameY / pageHeight,
      normalizedWidth: rightW / pageWidth,
      normalizedHeight: fieldH / pageHeight,
      placeholder: 'Enter full name',
      tabOrder: 4,
    },
    // ── Date Signed (auto-populated, placed near the signature) ──
    {
      templateVersionId: version.id,
      pageNumber: lastPage,
      fieldType: FieldType.DATE_SIGNED,
      label: 'Date Signed',
      recipientRole: 'signer_1',
      required: true,
      x: rightX,
      y: orgY + 50,
      width: 160,
      height: fieldH,
      normalizedX: rightX / pageWidth,
      normalizedY: (orgY + 50) / pageHeight,
      normalizedWidth: 160 / pageWidth,
      normalizedHeight: fieldH / pageHeight,
      tabOrder: 5,
    },
  ];

  await prisma.templateField.createMany({ data: fields });
  console.log(`✅ Created ${fields.length} template fields on page ${lastPage}`);

  // ── 9. Publish the template ──
  await prisma.templateVersion.update({
    where: { id: version.id },
    data: { isPublished: true, publishedAt: new Date() },
  });
  await prisma.template.update({
    where: { id: template.id },
    data: { status: 'PUBLISHED' },
  });
  console.log(`✅ Template published`);

  // ── 10. Audit ──
  await prisma.auditEvent.create({
    data: {
      tenantId: TENANT_ID,
      action: 'TEMPLATE_CREATED',
      resourceType: 'template',
      resourceId: template.id,
      userId: admin.id,
      metadata: {
        source: 'seed-uvation-msa',
        pageCount,
        fieldCount: fields.length,
        renderingMode: 'PDF_OVERLAY',
      },
    },
  });

  // ── Summary ──
  console.log('\n' + '='.repeat(60));
  console.log('  ✅ UVATION MSA TEMPLATE CREATED SUCCESSFULLY');
  console.log('='.repeat(60));
  console.log(`\n  Template ID    : ${template.id}`);
  console.log(`  Template Name  : ${TEMPLATE_NAME}`);
  console.log(`  Version        : v1 (PUBLISHED)`);
  console.log(`  Document Asset : ${asset.id}`);
  console.log(`  PDF Pages      : ${pageCount}`);
  console.log(`  Fields         : ${fields.length} on page ${lastPage}`);
  console.log(`  Rendering Mode : PDF_OVERLAY`);
  console.log('');
  console.log('  Field Layout (Page 19):');
  console.log('  ┌─────────────────────────────────────────────────┐');
  console.log('  │  Signature (signer_1)  │  Email (signer_1)      │');
  console.log('  │  Organization           │  Printed Name          │');
  console.log('  │                         │  Date Signed           │');
  console.log('  └─────────────────────────────────────────────────┘');
  console.log('');
  console.log(`  📋 View at: http://localhost:5173/templates/${template.id}/edit`);
  console.log('='.repeat(60));
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
