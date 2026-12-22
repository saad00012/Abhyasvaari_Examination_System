import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'admin:access', module: 'admin', description: 'Access admin dashboard' },
  { code: 'categories:manage', module: 'taxonomy', description: 'Manage categories, subjects, topics' },
  { code: 'questions:create', module: 'questions', description: 'Create and edit draft questions' },
  { code: 'questions:review', module: 'questions', description: 'Review and approve/reject questions' },
  { code: 'questions:publish', module: 'questions', description: 'Publish questions' },
  { code: 'imports:manage', module: 'imports', description: 'Upload and manage Excel imports' },
  { code: 'exams:manage', module: 'exams', description: 'Create and edit exams' },
  { code: 'exams:publish', module: 'exams', description: 'Publish and close exams' },
  { code: 'students:view', module: 'students', description: 'View student profiles and results' },
  { code: 'settings:manage', module: 'settings', description: 'Manage branding, roles, and system settings' },
  { code: 'audit:view', module: 'audit', description: 'View audit logs' },
] as const;

const ROLES: Record<string, readonly string[]> = {
  ADMIN: PERMISSIONS.map((p) => p.code),
  USER: [],
};

async function main() {
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }

  for (const [roleName, permCodes] of Object.entries(ROLES)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: { isSystem: true },
      create: { name: roleName, isSystem: true },
    });

    for (const code of permCodes) {
      const perm = await prisma.permission.findUnique({ where: { code } });
      if (perm) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
          update: {},
          create: { roleId: role.id, permissionId: perm.id },
        });
      }
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: 'branding' },
    update: {},
    create: {
      key: 'branding',
      valueJson: {
        appName: 'ExamPrep',
        primaryColor: '#0867AD',
        secondaryColor: '#0EA5E9',
        supportedLanguages: ['en', 'mr', 'hi'],
      },
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
