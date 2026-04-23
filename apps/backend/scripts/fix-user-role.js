const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const tenantId = '78d23efe-e312-454e-bb09-1ecc68e84d0e';

  // Find the Admin role for this tenant
  const adminRole = await p.role.findFirst({
    where: { tenantId, name: 'Admin', isSystem: true },
  });

  if (!adminRole) {
    console.error('No Admin role found for tenant', tenantId);
    process.exit(1);
  }

  console.log('Admin role ID:', adminRole.id);

  // Find the user's membership
  const membership = await p.userTenantMembership.findFirst({
    where: { tenantId },
    include: { user: { select: { email: true } }, role: { select: { name: true } } },
  });

  console.log('Current:', membership.user.email, '| role:', membership.role.name);

  // Update to Admin role
  const updated = await p.userTenantMembership.update({
    where: { id: membership.id },
    data: { roleId: adminRole.id },
    include: { role: { select: { name: true } } },
  });

  console.log('Updated to:', updated.role.name);

  // Verify Admin role has all permissions
  const permCount = await p.rolePermission.count({ where: { roleId: adminRole.id } });
  const totalPerms = await p.permission.count();
  console.log('Admin permissions:', permCount + '/' + totalPerms);

  await p.$disconnect();
})();
