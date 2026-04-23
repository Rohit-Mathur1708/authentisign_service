import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMISSIONS = [
  // Tenant
  { code: 'tenant.read', name: 'View Tenant', module: 'tenants' },
  { code: 'tenant.update', name: 'Update Tenant', module: 'tenants' },
  { code: 'tenant.branding', name: 'Manage Branding', module: 'tenants' },
  // Users
  { code: 'users.read', name: 'View Users', module: 'users' },
  { code: 'users.create', name: 'Create Users', module: 'users' },
  { code: 'users.update', name: 'Update Users', module: 'users' },
  { code: 'users.delete', name: 'Delete Users', module: 'users' },
  { code: 'users.invite', name: 'Invite Users', module: 'users' },
  // Roles
  { code: 'roles.read', name: 'View Roles', module: 'roles' },
  { code: 'roles.create', name: 'Create Roles', module: 'roles' },
  { code: 'roles.update', name: 'Update Roles', module: 'roles' },
  { code: 'roles.delete', name: 'Delete Roles', module: 'roles' },
  // Templates
  { code: 'templates.read', name: 'View Templates', module: 'templates' },
  { code: 'templates.create', name: 'Create Templates', module: 'templates' },
  { code: 'templates.update', name: 'Update Templates', module: 'templates' },
  { code: 'templates.delete', name: 'Delete Templates', module: 'templates' },
  { code: 'templates.publish', name: 'Publish Templates', module: 'templates' },
  // Envelopes
  { code: 'envelopes.read', name: 'View Envelopes', module: 'envelopes' },
  { code: 'envelopes.create', name: 'Create Envelopes', module: 'envelopes' },
  { code: 'envelopes.send', name: 'Send Envelopes', module: 'envelopes' },
  { code: 'envelopes.void', name: 'Void Envelopes', module: 'envelopes' },
  { code: 'envelopes.download', name: 'Download Documents', module: 'envelopes' },
  // Audit
  { code: 'audit.read', name: 'View Audit Logs', module: 'audit' },
  // Webhooks
  { code: 'webhooks.read', name: 'View Webhooks', module: 'webhooks' },
  { code: 'webhooks.create', name: 'Create Webhooks', module: 'webhooks' },
  { code: 'webhooks.update', name: 'Update Webhooks', module: 'webhooks' },
  { code: 'webhooks.delete', name: 'Delete Webhooks', module: 'webhooks' },
  // API Keys
  { code: 'apikeys.read', name: 'View API Keys', module: 'apikeys' },
  { code: 'apikeys.create', name: 'Create API Keys', module: 'apikeys' },
  { code: 'apikeys.revoke', name: 'Revoke API Keys', module: 'apikeys' },
  // Reports
  { code: 'reports.read', name: 'View Reports', module: 'reports' },
  // Settings
  { code: 'settings.read', name: 'View Settings', module: 'settings' },
  { code: 'settings.update', name: 'Update Settings', module: 'settings' },
];

async function main() {
  console.log('Seeding permissions...');

  // Create all permissions
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, module: perm.module },
      create: perm,
    });
  }

  console.log(`Created ${PERMISSIONS.length} permissions`);

  // Create demo tenant + admin user
  const passwordHash = await bcrypt.hash('Admin123!', 12);

  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo-org' },
    update: {},
    create: {
      name: 'Demo Organization',
      slug: 'demo-org',
      branding: {
        create: {
          companyName: 'Demo Organization',
          primaryColor: '#2563EB',
          secondaryColor: '#1E40AF',
        },
      },
    },
  });

  // Create admin role with all permissions
  const adminRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Admin' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Admin',
      description: 'Full access administrator',
      isSystem: true,
    },
  });

  // Assign all permissions to admin role
  const allPermissions = await prisma.permission.findMany();
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: adminRole.id, permissionId: perm.id },
    });
  }

  // Create editor role
  const editorRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Editor' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Editor',
      description: 'Can manage templates and envelopes',
      isSystem: true,
    },
  });

  const editorPermCodes = [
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
  const editorPerms = allPermissions.filter((p) => editorPermCodes.includes(p.code));
  for (const perm of editorPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: editorRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: editorRole.id, permissionId: perm.id },
    });
  }

  // Create viewer role
  const viewerRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Viewer' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Viewer',
      description: 'Read-only access',
      isSystem: true,
    },
  });

  const viewerPermCodes = ['templates.read', 'envelopes.read', 'audit.read', 'reports.read'];
  const viewerPerms = allPermissions.filter((p) => viewerPermCodes.includes(p.code));
  for (const perm of viewerPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: viewerRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: viewerRole.id, permissionId: perm.id },
    });
  }

  // Create demo admin user (tenant admin)
  const user = await prisma.user.upsert({
    where: { email: 'admin@demo.com' },
    update: {},
    create: {
      email: 'admin@demo.com',
      passwordHash,
      firstName: 'Demo',
      lastName: 'Admin',
      emailVerified: true,
    },
  });

  await prisma.userTenantMembership.upsert({
    where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
    update: {},
    create: {
      userId: user.id,
      tenantId: tenant.id,
      roleId: adminRole.id,
      isDefault: true,
    },
  });

  // Create platform Super Admin user (AuthentiSign application owner)
  const superAdminPasswordHash = await bcrypt.hash('SuperAdmin123!', 12);
  const superAdmin = await prisma.user.upsert({
    where: { email: 'r.mathur@uvation.com' },
    update: { isSuperAdmin: true },
    create: {
      email: 'r.mathur@uvation.com',
      passwordHash: superAdminPasswordHash,
      firstName: 'Rohit',
      lastName: 'Mathur',
      emailVerified: true,
      isSuperAdmin: true,
    },
  });

  // Super admin needs a tenant membership to pass auth guards
  await prisma.userTenantMembership.upsert({
    where: { userId_tenantId: { userId: superAdmin.id, tenantId: tenant.id } },
    update: {},
    create: {
      userId: superAdmin.id,
      tenantId: tenant.id,
      roleId: adminRole.id,
      isDefault: true,
    },
  });

  console.log('Seed complete!');
  console.log('Tenant admin: admin@demo.com / Admin123!');
  console.log('Super admin:  r.mathur@uvation.com / SuperAdmin123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
