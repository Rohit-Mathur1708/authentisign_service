const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
const fs = require('fs');
const path = require('path');
const { PDFDocument } = require('pdf-lib');

const TENANT_ID = '69f8b392-ae2b-4161-ae79-c03a783594df';
const USER_ID = '8b9bf52e-dc54-447d-9aaa-122af2a26099';
const crypto = require('crypto');

async function main() {
  // Find the most recent MSA PDF
  const storageDir = path.join(__dirname, '..', 'storage', TENANT_ID, 'documents');
  const files = fs
    .readdirSync(storageDir)
    .filter((f) => f.endsWith('.pdf') && !f.startsWith('builder-'))
    .sort()
    .reverse();

  // Use the most recent one
  const pdfFile = files[0];
  const pdfPath = path.join(storageDir, pdfFile);
  const pdfBuffer = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBuffer);
  const pageCount = pdfDoc.getPageCount();

  const pageMeta = [];
  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    pageMeta.push({ page: i + 1, width, height });
  }

  console.log(`PDF: ${pdfFile}`);
  console.log(`Pages: ${pageCount}`);
  console.log(`Dimensions: ${pageMeta[0].width} x ${pageMeta[0].height}`);
  const lastPage = pageMeta[pageCount - 1];
  console.log(`Last page: ${lastPage.width} x ${lastPage.height}`);

  // Save a fresh copy
  const filename = `${Date.now()}-uvation-msa.pdf`;
  const storagePath = `${TENANT_ID}/documents/${filename}`;
  fs.writeFileSync(path.join(storageDir, filename), pdfBuffer);

  // Create DocumentAsset
  const checksum = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
  const asset = await p.documentAsset.create({
    data: {
      tenantId: TENANT_ID,
      originalFileName: 'Uvation MSA.pdf',
      storagePath,
      mimeType: 'application/pdf',
      fileSize: pdfBuffer.length,
      checksum,
      pageCount,
      pageMeta,
      uploadedById: USER_ID,
    },
  });
  console.log(`Asset: ${asset.id}`);

  // Create Template
  const template = await p.template.create({
    data: {
      tenantId: TENANT_ID,
      name: 'Uvation Master Services Agreement',
      description:
        'Uvation MSA — 19-page legal document with Standard Terms and Conditions, Colocation Services, Cloud/Managed Services, Payment Terms, Termination, Security, Insurance, Indemnity, Confidentiality, Compliance, and SLA. Client signature section on page 19.',
      status: 'DRAFT',
      createdById: USER_ID,
    },
  });
  console.log(`Template: ${template.id}`);

  // Create TemplateVersion
  const version = await p.templateVersion.create({
    data: {
      templateId: template.id,
      version: 1,
      renderingMode: 'PDF_OVERLAY',
      documentAssetId: asset.id,
      changeNote: 'Initial version — Uvation MSA with signature fields on page 19',
    },
  });
  console.log(`Version: ${version.id}`);

  // Create fields on the last page (page 19)
  // Page 19 signature area:
  //   "Client" / "Agreed and Accepted by:"
  //   Row 1: Signature (left) | Email (right)
  //   Row 2: Organization (left) | Printed Name (right)
  //
  // A4 page: ~595 x 842 pts
  const pw = lastPage.width; // ~595
  const ph = lastPage.height; // ~842

  // Signature area starts roughly at 73% down the page
  // Based on PDF inspection:
  //   "Client" text at ~y=590, "Agreed and Accepted by:" at ~y=610
  //   Signature box: y≈645, left side
  //   Email: y≈650, right side
  //   "Signature" label: y≈690
  //   "Email" label: y≈690
  //   Organization: y≈720, left side
  //   Printed Name: y≈720, right side
  //   "Organization" label: y≈748
  //   "Printed Name" label: y≈748

  const fields = [
    {
      templateVersionId: version.id,
      pageNumber: pageCount,
      fieldType: 'SIGNATURE',
      label: 'Signature',
      recipientRole: 'signer_1',
      required: true,
      x: 55,
      y: 640,
      width: 190,
      height: 42,
      normalizedX: 55 / pw,
      normalizedY: 640 / ph,
      normalizedWidth: 190 / pw,
      normalizedHeight: 42 / ph,
      placeholder: 'Enter Signature',
      tabOrder: 1,
    },
    {
      templateVersionId: version.id,
      pageNumber: pageCount,
      fieldType: 'EMAIL',
      label: 'Email',
      recipientRole: 'signer_1',
      required: true,
      x: 370,
      y: 648,
      width: 200,
      height: 28,
      normalizedX: 370 / pw,
      normalizedY: 648 / ph,
      normalizedWidth: 200 / pw,
      normalizedHeight: 28 / ph,
      placeholder: 'Enter email address',
      tabOrder: 2,
    },
    {
      templateVersionId: version.id,
      pageNumber: pageCount,
      fieldType: 'COMPANY',
      label: 'Organization',
      recipientRole: 'signer_1',
      required: true,
      x: 55,
      y: 725,
      width: 130,
      height: 28,
      normalizedX: 55 / pw,
      normalizedY: 725 / ph,
      normalizedWidth: 130 / pw,
      normalizedHeight: 28 / ph,
      placeholder: 'Enter organization name',
      tabOrder: 3,
    },
    {
      templateVersionId: version.id,
      pageNumber: pageCount,
      fieldType: 'FULL_NAME',
      label: 'Printed Name',
      recipientRole: 'signer_1',
      required: true,
      x: 370,
      y: 725,
      width: 180,
      height: 28,
      normalizedX: 370 / pw,
      normalizedY: 725 / ph,
      normalizedWidth: 180 / pw,
      normalizedHeight: 28 / ph,
      placeholder: 'Enter full name',
      tabOrder: 4,
    },
    {
      templateVersionId: version.id,
      pageNumber: pageCount,
      fieldType: 'DATE_SIGNED',
      label: 'Date Signed',
      recipientRole: 'signer_1',
      required: true,
      x: 370,
      y: 780,
      width: 160,
      height: 26,
      normalizedX: 370 / pw,
      normalizedY: 780 / ph,
      normalizedWidth: 160 / pw,
      normalizedHeight: 26 / ph,
      tabOrder: 5,
    },
  ];

  await p.templateField.createMany({ data: fields });
  console.log(`Created ${fields.length} fields on page ${pageCount}`);

  // Publish
  await p.templateVersion.update({
    where: { id: version.id },
    data: { isPublished: true, publishedAt: new Date() },
  });
  await p.template.update({
    where: { id: template.id },
    data: { status: 'PUBLISHED' },
  });

  // Audit
  await p.auditEvent.create({
    data: {
      tenantId: TENANT_ID,
      action: 'TEMPLATE_CREATED',
      resourceType: 'template',
      resourceId: template.id,
      userId: USER_ID,
      metadata: { source: 'seed-uvation-msa', pageCount, fieldCount: fields.length },
    },
  });

  console.log('');
  console.log('='.repeat(60));
  console.log('  UVATION MSA TEMPLATE CREATED');
  console.log('='.repeat(60));
  console.log(`  Template ID : ${template.id}`);
  console.log(`  Name        : Uvation Master Services Agreement`);
  console.log(`  Status      : PUBLISHED`);
  console.log(`  Pages       : ${pageCount}`);
  console.log(`  Fields      : ${fields.length} on page ${pageCount}`);
  console.log(`  User        : r.mathur@uvation.com`);
  console.log(`  Tenant      : Rohit's Organization`);
  console.log(`  View at     : http://localhost:5173/templates/${template.id}/edit`);
  console.log('='.repeat(60));
}

main()
  .catch((e) => {
    console.error('Failed:', e.message);
    process.exit(1);
  })
  .finally(() => p.$disconnect());
