import { PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'node:crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

async function upsertAccount(
  email: string,
  password: string,
  fullName: string,
  roleName: 'ADMIN' | 'USER',
) {
  const role = await prisma.role.findUnique({ where: { name: roleName } });
  if (!role) throw new Error(`Role ${roleName} not found. Run pnpm db:seed first.`);

  const passwordHash = hashPassword(password);
  const existing = await prisma.userProfile.findUnique({ where: { email } });

  const user = existing
    ? await prisma.userProfile.update({
        where: { id: existing.id },
        data: { fullName, passwordHash } as never,
      })
    : await prisma.userProfile.create({
        data: { email, fullName, passwordHash } as never,
      });

  await prisma.userRole.deleteMany({ where: { userId: user.id } });
  await prisma.userRole.create({
    data: { userId: user.id, roleId: role.id },
  });

  console.log(`${roleName} ready: ${email} / ${password}`);
}

async function main() {
  await upsertAccount('admin@gmail.com', 'admin@1234', 'ExamPrep Admin', 'ADMIN');
  await upsertAccount('user@gmail.com', 'user@1234', 'ExamPrep User', 'USER');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
