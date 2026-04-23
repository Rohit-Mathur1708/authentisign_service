const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const user = await p.user.findFirst({
    where: { email: 'admin@demo.com' },
    select: { id: true, email: true },
  });
  console.log('Admin user:', JSON.stringify(user));

  const templates = await p.template.findMany({
    where: { tenantId: 'db7c2f12-7384-412c-bc03-0fdd6b98cf02' },
    select: { id: true, name: true, status: true },
    take: 10,
  });
  console.log('Templates:', JSON.stringify(templates, null, 2));

  const assets = await p.documentAsset.findMany({
    where: { tenantId: 'db7c2f12-7384-412c-bc03-0fdd6b98cf02' },
    select: { id: true, originalFileName: true, pageCount: true, storagePath: true },
    take: 10,
  });
  console.log('Assets:', JSON.stringify(assets, null, 2));
}

main()
  .catch(console.error)
  .finally(() => p.$disconnect());
