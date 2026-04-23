const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const TENANT_ID = '69f8b392-ae2b-4161-ae79-c03a783594df';
const USER_ID = '8b9bf52e-dc54-447d-9aaa-122af2a26099';

async function main() {
  // Check storage dir
  const fs = require('fs');
  const path = require('path');
  const storageDir = path.join(__dirname, '..', 'storage', TENANT_ID, 'documents');
  const files = fs.existsSync(storageDir) ? fs.readdirSync(storageDir) : [];
  console.log('Storage files:', files);

  // Check existing templates
  const templates = await p.template.findMany({
    where: { tenantId: TENANT_ID },
    select: { id: true, name: true, status: true },
  });
  console.log('Templates:', JSON.stringify(templates, null, 2));

  // Check existing assets
  const assets = await p.documentAsset.findMany({
    where: { tenantId: TENANT_ID },
    select: { id: true, originalFileName: true, pageCount: true, storagePath: true },
  });
  console.log('Assets:', JSON.stringify(assets, null, 2));

  // Check membership/role
  const membership = await p.tenantMembership.findFirst({
    where: { tenantId: TENANT_ID, userId: USER_ID },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  if (membership && membership.role) {
    const perms = membership.role.permissions.map((rp) => rp.permission.name);
    console.log('Role:', membership.role.name);
    console.log('Has templates.create:', perms.includes('templates.create'));
    console.log('Has templates.publish:', perms.includes('templates.publish'));
  } else {
    console.log('No role/membership found');
  }
}

main()
  .catch(console.error)
  .finally(() => p.$disconnect());
