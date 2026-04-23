const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  // Find user's membership and role for tenant 78d23efe
  const memberships = await p.userTenantMembership.findMany({
    where: { tenantId: '78d23efe-e312-454e-bb09-1ecc68e84d0e' },
    include: {
      user: { select: { email: true } },
      role: { select: { name: true, isSystem: true } },
    },
  });
  console.log('=== Memberships for tenant 78d23efe ===');
  memberships.forEach((m) =>
    console.log(
      m.user.email,
      '| role:',
      JSON.stringify(m.role.name),
      '| isSystem:',
      m.role.isSystem,
    ),
  );

  // Also check all distinct role names in the system
  const roles = await p.role.findMany({
    select: { name: true, isSystem: true },
    distinct: ['name'],
  });
  console.log('\n=== All role names ===');
  roles.forEach((r) => console.log('name:', JSON.stringify(r.name), '| isSystem:', r.isSystem));

  await p.$disconnect();
})();
