import { PrismaClient } from '@prisma/client';

const p = new PrismaClient();

async function main() {
  const updates = [
    // Row 1: Full Name (left) + Email (right)
    { id: '0b46b2a6-737e-4a0f-8d29-afc7abea43ad', // FULL_NAME
      x: 50, y: 350, w: 230, h: 28,
      nx: 0.082, ny: 0.442, nw: 0.376, nh: 0.035 },
    { id: '782df3a9-e953-4637-916b-8da2c8f12f67', // EMAIL
      x: 320, y: 350, w: 230, h: 28,
      nx: 0.523, ny: 0.442, nw: 0.376, nh: 0.035 },

    // Row 2: Company (left) + Title (right)
    { id: 'ae894db9-89bc-4a59-8401-7d0ac89a539b', // COMPANY
      x: 50, y: 400, w: 230, h: 28,
      nx: 0.082, ny: 0.505, nw: 0.376, nh: 0.035 },
    { id: '401962e2-71db-4132-9734-eb73f5dd0754', // TITLE
      x: 320, y: 400, w: 230, h: 28,
      nx: 0.523, ny: 0.505, nw: 0.376, nh: 0.035 },

    // Row 3: Date Signed (left) + Checkbox (right)
    { id: '1195a645-2ea3-405e-a017-456829f49117', // DATE_SIGNED
      x: 50, y: 455, w: 180, h: 28,
      nx: 0.082, ny: 0.574, nw: 0.294, nh: 0.035 },
    { id: '216dbc8f-80f0-4118-a3ae-51b628f4caa7', // CHECKBOX
      x: 320, y: 460, w: 22, h: 22,
      nx: 0.523, ny: 0.581, nw: 0.036, nh: 0.028 },

    // Row 4: Signature (left, large box) + Initials (right)
    { id: '66bf8795-dcdf-4f79-8aed-32418a6828e5', // SIGNATURE
      x: 50, y: 510, w: 250, h: 65,
      nx: 0.082, ny: 0.644, nw: 0.408, nh: 0.082 },
    { id: 'ff5ce7c1-52d1-4a58-94e0-82ee24bf61e4', // INITIALS
      x: 350, y: 520, w: 90, h: 45,
      nx: 0.572, ny: 0.657, nw: 0.147, nh: 0.057 },
  ];

  for (const u of updates) {
    await p.templateField.update({
      where: { id: u.id },
      data: {
        pageNumber: 23,
        x: u.x,
        y: u.y,
        width: u.w,
        height: u.h,
        normalizedX: u.nx,
        normalizedY: u.ny,
        normalizedWidth: u.nw,
        normalizedHeight: u.nh,
      },
    });
    console.log('Updated:', u.id);
  }

  // Verify
  const fields = await p.templateField.findMany({
    where: { templateVersionId: '8504a92d-2343-40c5-a2a7-aeb004797d9d' },
    orderBy: { y: 'asc' },
  });
  console.log('\n--- ALL FIELDS ON PAGE 23 ---');
  for (const f of fields) {
    console.log(`${f.fieldType} | ${f.label} | page:${f.pageNumber} | x:${f.x} y:${f.y}`);
  }

  await p.$disconnect();
}

main().catch(console.error);
