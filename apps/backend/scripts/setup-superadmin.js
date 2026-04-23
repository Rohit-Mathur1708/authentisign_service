const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const email = 'r.mathur@uvation.com';
  const existing = await prisma.user.findUnique({ where: { email } });
  console.log('Existing user:', existing ? existing.id : 'NOT FOUND');

  const passwordHash = await bcrypt.hash('SuperAdmin123!', 12);

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { isSuperAdmin: true, passwordHash },
    });
    console.log('Updated existing user to super admin');

    // Ensure tenant membership exists
    const membership = await prisma.userTenantMembership.findFirst({
      where: { userId: existing.id },
    });
    if (!membership) {
      const tenant = await prisma.tenant.findFirst({ where: { slug: 'demo-org' } });
      if (tenant) {
        const adminRole = await prisma.role.findFirst({
          where: { tenantId: tenant.id, name: 'Admin' },
        });
        if (adminRole) {
          await prisma.userTenantMembership.create({
            data: {
              userId: existing.id,
              tenantId: tenant.id,
              roleId: adminRole.id,
              isDefault: true,
            },
          });
          console.log('Created tenant membership');
        }
      }
    }
  } else {
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: 'Rohit',
        lastName: 'Mathur',
        emailVerified: true,
        isSuperAdmin: true,
      },
    });
    console.log('Created new super admin user:', user.id);

    const tenant = await prisma.tenant.findFirst({ where: { slug: 'demo-org' } });
    if (tenant) {
      const adminRole = await prisma.role.findFirst({
        where: { tenantId: tenant.id, name: 'Admin' },
      });
      if (adminRole) {
        await prisma.userTenantMembership.create({
          data: { userId: user.id, tenantId: tenant.id, roleId: adminRole.id, isDefault: true },
        });
        console.log('Created tenant membership');
      }
    }
  }

  const result = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      isSuperAdmin: true,
      firstName: true,
      lastName: true,
      memberships: { select: { tenantId: true, role: { select: { name: true } } } },
    },
  });
  console.log('Final state:', JSON.stringify(result, null, 2));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
