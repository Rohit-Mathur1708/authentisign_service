const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const user = await p.user.findFirst({
    where: { email: 'r.mathur@uvation.com' },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      memberships: { select: { tenantId: true, tenant: { select: { name: true } } } },
    },
  });
  console.log('User:', JSON.stringify(user, null, 2));
}

main()
  .catch(console.error)
  .finally(() => p.$disconnect());
