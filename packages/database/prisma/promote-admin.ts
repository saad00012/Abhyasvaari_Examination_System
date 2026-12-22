import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: tsx prisma/promote-admin.ts <user-email>');
    process.exit(1);
  }

  const user = await prisma.userProfile.findUnique({ where: { email } });
  if (!user) {
    console.error(`UserProfile not found for email: ${email}. Sign in once first so your profile is provisioned.`);
    process.exit(1);
  }

  const adminRole = await prisma.role.findUnique({
    where: { name: 'ADMIN' },
  });
  if (!adminRole) {
    console.error('ADMIN role not found. Run pnpm db:seed first.');
    process.exit(1);
  }

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: adminRole.id } },
    update: {},
    create: { userId: user.id, roleId: adminRole.id },
  });

  console.log(`Promoted ${email} to ADMIN.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
