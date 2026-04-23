const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const EDITOR_PERM_CODES = [
  'templates.read',
  'templates.create',
  'templates.update',
  'templates.publish',
  'envelopes.read',
  'envelopes.create',
  'envelopes.send',
  'envelopes.download',
  'audit.read',
  'reports.read',
];

const VIEWER_PERM_CODES = ['templates.read', 'envelopes.read', 'audit.read', 'reports.read'];

async function ensureRoleWithPerms(tenantId, name, description, permCodes, allPerms) {
  let role = await prisma.role.findFirst({ where: { tenantId, name } });
  if (!role) {
    role = await prisma.role.create({
      data: { tenantId, name, description, isSystem: true },
    });
    console.log(`  Created role: ${name}`);
  } else {
    console.log(`  Role exists: ${name}`);
  }

  const perms = allPerms.filter((p) => permCodes.includes(p.code));
  if (perms.length > 0) {
    await prisma.rolePermission.createMany({
      data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
      skipDuplicates: true,
    });
    console.log(`    -> Ensured ${perms.length} permissions for ${name}`);
  }
  return role;
}

async function main() {
  const email = 'r.mathur@uvation.com';

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      memberships: {
        include: {
          role: { include: { permissions: true } },
          tenant: true,
        },
      },
    },
  });

  if (!user) {
    console.log('User not found:', email);
    return;
  }

  console.log('User:', user.id, user.email);

  const allPerms = await prisma.permission.findMany();
  console.log('Total system permissions:', allPerms.length);

  for (const m of user.memberships) {
    const tenantId = m.tenant.id;
    console.log(`\nTenant: ${m.tenant.name} (${tenantId})`);

    // Ensure Admin role has all permissions
    const existing = new Set(m.role.permissions.map((rp) => rp.permissionId));
    const missing = allPerms.filter((p) => !existing.has(p.id));
    if (missing.length > 0) {
      await prisma.rolePermission.createMany({
        data: missing.map((p) => ({ roleId: m.role.id, permissionId: p.id })),
        skipDuplicates: true,
      });
      console.log(`  Admin: assigned ${missing.length} missing permissions`);
    } else {
      console.log('  Admin: already has all permissions');
    }

    // Ensure Editor and Viewer roles exist with correct permissions
    await ensureRoleWithPerms(
      tenantId,
      'Editor',
      'Can manage templates and envelopes',
      EDITOR_PERM_CODES,
      allPerms,
    );
    await ensureRoleWithPerms(tenantId, 'Viewer', 'Read-only access', VIEWER_PERM_CODES, allPerms);
  }

  console.log('\nDone!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
