/**
 * Update field positions for the Uvation MSA template to match
 * the exact signature area layout on page 19 of the attached PDF.
 *
 * Page 19 layout (from PDF inspection):
 *   - Exhibit A: Service Level Agreement (title)
 *   - SLA exclusions (4 items)
 *   - SLA types (2 items)
 *   - "Client" heading
 *   - "Agreed and Accepted by:"
 *   - Signature field (left) | Email field (right)     ~row at y≈660
 *   - Organization (left)    | Printed Name (right)    ~row at y≈740
 *
 * Page dimensions: 594.96 × 841.92 pts (≈A4)
 */

const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const TEMPLATE_ID = 'ee924fc0-3266-45c5-b035-366d78e0df2b';

async function main() {
  // Get the template version
  const version = await p.templateVersion.findFirst({
    where: { templateId: TEMPLATE_ID },
    orderBy: { version: 'desc' },
    include: { fields: true, documentAsset: true },
  });

  if (!version) {
    console.error('Version not found');
    return;
  }

  const pageWidth = 594.96;
  const pageHeight = 841.92;

  // Precise field positions based on PDF page 19 content analysis:
  //
  // The signature section starts after "Agreed and Accepted by:" at roughly y=600
  //
  // Row 1 (Signature/Email): signature box centered around y≈650, height≈40
  //   - Left column:  x≈55..235  (Signature box with placeholder "Enter Signature")
  //   - Right column: x≈370..580 (Email)
  //
  // Row 2 (Organization/Printed Name): centered around y≈730
  //   - Left column:  x≈55..140  (Organization field: "Synch")
  //   - Right column: x≈370..540 (Printed Name field: "Aman Prakash")
  //
  // "Signature" label underneath signature box at y≈695
  // "Email" label underneath email field at y≈700
  // "Organization" label underneath org field at y≈760
  // "Printed Name" label underneath name field at y≈760

  const fieldUpdates = [
    {
      // Signature: left column, first row
      tabOrder: 1,
      x: 55,
      y: 640,
      width: 190,
      height: 42,
    },
    {
      // Email: right column, first row
      tabOrder: 2,
      x: 370,
      y: 648,
      width: 200,
      height: 28,
    },
    {
      // Organization: left column, second row
      tabOrder: 3,
      x: 55,
      y: 725,
      width: 130,
      height: 28,
    },
    {
      // Printed Name: right column, second row
      tabOrder: 4,
      x: 370,
      y: 725,
      width: 180,
      height: 28,
    },
    {
      // Date Signed: below printed name
      tabOrder: 5,
      x: 370,
      y: 780,
      width: 160,
      height: 26,
    },
  ];

  for (const update of fieldUpdates) {
    const field = version.fields.find((f) => f.tabOrder === update.tabOrder);
    if (!field) {
      console.log(`Field with tabOrder ${update.tabOrder} not found`);
      continue;
    }

    await p.templateField.update({
      where: { id: field.id },
      data: {
        x: update.x,
        y: update.y,
        width: update.width,
        height: update.height,
        normalizedX: update.x / pageWidth,
        normalizedY: update.y / pageHeight,
        normalizedWidth: update.width / pageWidth,
        normalizedHeight: update.height / pageHeight,
      },
    });
    console.log(
      `✅ Updated ${field.fieldType} "${field.label}" → (${update.x},${update.y}) ${update.width}×${update.height}`,
    );
  }

  console.log('\n✅ All field positions updated.');
}

main()
  .catch(console.error)
  .finally(() => p.$disconnect());
