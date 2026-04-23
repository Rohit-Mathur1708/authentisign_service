const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const p = new PrismaClient();

async function main() {
  // Check the user
  const user = await p.user.findFirst({
    where: { email: 'r.mathur@uvation.com' },
    select: {
      id: true,
      email: true,
      status: true,
      isSuperAdmin: true,
      passwordHash: true,
      mfaEnabled: true,
    },
  });
  console.log('\n=== User Record ===');
  console.log(JSON.stringify({ ...user, passwordHash: user?.passwordHash ? '[EXISTS]' : '[MISSING]' }, null, 2));

  if (user?.passwordHash) {
    // Test passwords
    const tests = ['Rohit@123', 'SuperAdmin123!', 'Admin123!'];
    for (const pwd of tests) {
      const match = await bcrypt.compare(pwd, user.passwordHash);
      console.log(`  Password "${pwd}" => ${match ? 'MATCH' : 'no match'}`);
    }
  }

  // Check lockout
  const lockouts = await p.loginAttempt.findMany({
    where: { email: 'r.mathur@uvation.com' },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  console.log('\n=== Recent Login Attempts ===');
  console.log(JSON.stringify(lockouts, null, 2));

  // Check memberships
  const memberships = await p.tenantMembership.findMany({
    where: { userId: user?.id },
    include: { tenant: { select: { id: true, name: true, slug: true } }, role: { select: { name: true } } },
  });
  console.log('\n=== Memberships ===');
  console.log(JSON.stringify(memberships.map(m => ({
    tenantId: m.tenant.id,
    tenantName: m.tenant.name,
    role: m.role.name,
    isDefault: m.isDefault,
  })), null, 2));

  // Also check other admin users
  const admins = await p.user.findMany({
    where: { OR: [{ isSuperAdmin: true }, { memberships: { some: { role: { name: 'Admin' } } } }] },
    select: { email: true, status: true, isSuperAdmin: true, passwordHash: true },
    take: 10,
  });
  console.log('\n=== All Admin Users ===');
  for (const a of admins) {
    console.log(`  ${a.email} | status=${a.status} | superAdmin=${a.isSuperAdmin} | hasPassword=${!!a.passwordHash}`);
  }

  await p.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
