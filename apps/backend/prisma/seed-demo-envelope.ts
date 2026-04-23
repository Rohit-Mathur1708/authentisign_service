/**
 * Seed script: Creates a complete demo envelope with MSA PDF, template fields, and recipients.
 * Run from apps/backend: npx ts-node prisma/seed-demo-envelope.ts
 */

import { PrismaClient, FieldType } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { PDFDocument } from 'pdf-lib';

const prisma = new PrismaClient();

const TENANT_ID = 'db7c2f12-7384-412c-bc03-0fdd6b98cf02';
const PDF_PATH = '/Users/nikhilkatiyar/Desktop/undefined MSA 1.pdf';

async function main() {
  console.log('🔧 Starting demo envelope seed...\n');

  // 1. Find admin user
  const admin = await prisma.user.findFirst({
    where: {
      email: 'admin@demo.com',
      memberships: { some: { tenantId: TENANT_ID } },
    },
  });
  if (!admin) throw new Error('Admin user not found. Run base seed first.');
  console.log(`✅ Admin user: ${admin.email} (${admin.id})`);

  // 2. Read and analyze the PDF
  const pdfBuffer = fs.readFileSync(PDF_PATH);
  const pdfDoc = await PDFDocument.load(pdfBuffer);
  const pageCount = pdfDoc.getPageCount();
  const pageMeta: any[] = [];
  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    pageMeta.push({ page: i + 1, width, height });
  }
  console.log(`📄 PDF: ${pageCount} pages, ${pdfBuffer.length} bytes`);

  // 3. Save PDF to storage directory
  const storageDir = path.join(__dirname, '..', 'storage', TENANT_ID, 'documents');
  fs.mkdirSync(storageDir, { recursive: true });
  const filename = `${Date.now()}-msa-demo.pdf`;
  const storagePath = `${TENANT_ID}/documents/${filename}`;
  fs.writeFileSync(path.join(storageDir, filename), pdfBuffer);
  console.log(`💾 Saved to: ${storagePath}`);

  // 4. Create DocumentAsset record
  const checksum = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
  const asset = await prisma.documentAsset.create({
    data: {
      tenantId: TENANT_ID,
      originalFileName: 'MSA Agreement.pdf',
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

  // 5. Create Template
  const template = await prisma.template.create({
    data: {
      tenantId: TENANT_ID,
      name: 'Master Service Agreement',
      description: 'Standard MSA with signature, company info, and approval fields for embedded signing demo.',
      status: 'DRAFT',
      createdById: admin.id,
    },
  });
  console.log(`✅ Template: ${template.id}`);

  // 6. Create TemplateVersion
  const version = await prisma.templateVersion.create({
    data: {
      templateId: template.id,
      version: 1,
      documentAssetId: asset.id,
      changeNote: 'Initial version with all field types for demo',
    },
  });
  console.log(`✅ TemplateVersion: ${version.id} (v1)`);

  // 7. Create TemplateFields — diverse set for demo
  // Using page 1 dimensions. Normalized coordinates place fields on the document.
  const fields = [
    // -- Signer 1 fields (bottom half of page 1) --
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.FULL_NAME,
      label: 'Full Name',
      recipientRole: 'signer_1',
      required: true,
      x: 72, y: 580,
      width: 200, height: 24,
      normalizedX: 0.12, normalizedY: 0.73,
      normalizedWidth: 0.33, normalizedHeight: 0.03,
      placeholder: 'Enter your full name',
      tabOrder: 1,
    },
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.EMAIL,
      label: 'Email Address',
      recipientRole: 'signer_1',
      required: true,
      x: 72, y: 610,
      width: 200, height: 24,
      normalizedX: 0.12, normalizedY: 0.77,
      normalizedWidth: 0.33, normalizedHeight: 0.03,
      placeholder: 'you@company.com',
      tabOrder: 2,
    },
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.COMPANY,
      label: 'Company Name',
      recipientRole: 'signer_1',
      required: true,
      x: 320, y: 580,
      width: 200, height: 24,
      normalizedX: 0.53, normalizedY: 0.73,
      normalizedWidth: 0.33, normalizedHeight: 0.03,
      placeholder: 'Your company name',
      tabOrder: 3,
    },
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.TITLE,
      label: 'Job Title',
      recipientRole: 'signer_1',
      required: false,
      x: 320, y: 610,
      width: 200, height: 24,
      normalizedX: 0.53, normalizedY: 0.77,
      normalizedWidth: 0.33, normalizedHeight: 0.03,
      placeholder: 'e.g. CTO, Director',
      tabOrder: 4,
    },
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.CHECKBOX,
      label: 'I agree to the terms and conditions',
      recipientRole: 'signer_1',
      required: true,
      x: 72, y: 650,
      width: 20, height: 20,
      normalizedX: 0.12, normalizedY: 0.82,
      normalizedWidth: 0.033, normalizedHeight: 0.025,
      tabOrder: 5,
    },
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.DATE_SIGNED,
      label: 'Date Signed',
      recipientRole: 'signer_1',
      required: true,
      x: 320, y: 650,
      width: 150, height: 24,
      normalizedX: 0.53, normalizedY: 0.82,
      normalizedWidth: 0.25, normalizedHeight: 0.03,
      tabOrder: 6,
    },
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.SIGNATURE,
      label: 'Signature',
      recipientRole: 'signer_1',
      required: true,
      x: 72, y: 700,
      width: 250, height: 60,
      normalizedX: 0.12, normalizedY: 0.88,
      normalizedWidth: 0.41, normalizedHeight: 0.075,
      tabOrder: 7,
    },
    {
      templateVersionId: version.id,
      pageNumber: 1,
      fieldType: FieldType.INITIALS,
      label: 'Initials',
      recipientRole: 'signer_1',
      required: true,
      x: 350, y: 710,
      width: 80, height: 40,
      normalizedX: 0.58, normalizedY: 0.89,
      normalizedWidth: 0.13, normalizedHeight: 0.05,
      tabOrder: 8,
    },
  ];

  await prisma.templateField.createMany({ data: fields });
  console.log(`✅ Created ${fields.length} template fields`);

  // 8. Publish the template
  await prisma.templateVersion.update({
    where: { id: version.id },
    data: { isPublished: true, publishedAt: new Date() },
  });
  await prisma.template.update({
    where: { id: template.id },
    data: { status: 'PUBLISHED' },
  });
  console.log(`✅ Template published`);

  // 9. Create Envelope
  const envelope = await prisma.envelope.create({
    data: {
      tenantId: TENANT_ID,
      templateId: template.id,
      subject: 'Master Service Agreement — Demo Signing',
      message: 'Please review and sign the attached Master Service Agreement. This is a demo for the embedded signing experience.',
      status: 'DRAFT',
      createdById: admin.id,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  });
  console.log(`✅ Envelope: ${envelope.id}`);

  // 10. Create EnvelopeDocument (links envelope to PDF + template version)
  const envelopeDoc = await prisma.envelopeDocument.create({
    data: {
      envelopeId: envelope.id,
      templateVersionId: version.id,
      sourceAssetId: asset.id,
      orderIndex: 0,
    },
  });
  console.log(`✅ EnvelopeDocument: ${envelopeDoc.id}`);

  // 11. Create Recipient
  const recipient = await prisma.envelopeRecipient.create({
    data: {
      envelopeId: envelope.id,
      email: 'signer@demo.com',
      name: 'Demo Signer',
      recipientType: 'SIGNER',
      recipientRole: 'signer_1',
      routingOrder: 1,
      status: 'SENT',
    },
  });
  console.log(`✅ Recipient: ${recipient.id} (${recipient.email})`);

  // 12. Update envelope to SENT
  await prisma.envelope.update({
    where: { id: envelope.id },
    data: { status: 'SENT', sentAt: new Date() },
  });

  // 13. Audit
  await prisma.auditEvent.create({
    data: {
      tenantId: TENANT_ID,
      action: 'ENVELOPE_SENT',
      resourceType: 'envelope',
      resourceId: envelope.id,
      userId: admin.id,
      metadata: { source: 'demo-seed' },
    },
  });

  console.log('\n' + '='.repeat(60));
  console.log('🎉 DEMO ENVELOPE READY!');
  console.log('='.repeat(60));
  console.log(`\nEnvelope ID : ${envelope.id}`);
  console.log(`Recipient ID: ${recipient.id}`);
  console.log(`Template    : ${template.name}`);
  console.log(`PDF         : MSA Agreement.pdf (${pageCount} pages)`);
  console.log(`Fields      : ${fields.length} (Signature, Initials, Full Name, Email, Company, Title, Checkbox, Date)`);
  console.log(`\n📋 Copy these for the demo page at http://localhost:5173/demo :`);
  console.log(`   Envelope ID : ${envelope.id}`);
  console.log(`   Recipient ID: ${recipient.id}`);
  console.log('='.repeat(60));
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
