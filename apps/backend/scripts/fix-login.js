const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const p = new PrismaClient();

async function main() {
  const newPassword = 'Rohit@123';
  const hash = await bcrypt.hash(newPassword, 12);

  // Update password for super admin
  const updated = await p.user.update({
    where: { email: 'r.mathur@uvation.com' },
    data: { passwordHash: hash },
    select: { id: true, email: true, status: true, isSuperAdmin: true },
  });
  console.log('Password updated for:', JSON.stringify(updated, null, 2));

  // Clear lockout
  const deleted = await p.loginAttempt.deleteMany({
    where: { email: 'r.mathur@uvation.com' },
  });
  console.log('Cleared', deleted.count, 'lockout record(s)');

  // Also clear lockouts for ALL users (in case other admins are locked too)
  const allCleared = await p.loginAttempt.deleteMany({});
  console.log('Cleared all lockout records:', allCleared.count, 'total');

  // Verify
  const user = await p.user.findFirst({
    where: { email: 'r.mathur@uvation.com' },
    select: { passwordHash: true },
  });
  const verify = await bcrypt.compare(newPassword, user.passwordHash);
  console.log(`\nVerification: "${newPassword}" => ${verify ? 'SUCCESS' : 'FAILED'}`);

  await p.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
