const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const allPerms = await p.permission.findMany();
  console.log('Total permissions in system:', allPerms.length);
  if (allPerms.length > 0) {
    console.log('Permission codes:', allPerms.map((p) => p.code).join(', '));
  }

  const adminRoles = await p.role.findMany({
    where: { name: 'Admin', isSystem: true },
    include: {
      _count: { select: { permissions: true } },
      tenant: { select: { name: true, id: true } },
    },
  });

  console.log('\n--- Admin Roles ---');
  for (const role of adminRoles) {
    const permCount = role._count.permissions;
    const gap = allPerms.length - permCount;
    console.log(
      `Tenant: ${role.tenant?.name} (${role.tenant?.id}) | ` +
        `Permissions: ${permCount}/${allPerms.length}` +
        (gap > 0 ? ` | MISSING ${gap}` : ' | OK'),
    );
  }

  await p.$disconnect();
})();
