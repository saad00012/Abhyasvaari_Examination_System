import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const MERGE_MAP: Array<{ oldSlug: string; targetSlug: string }> = [
  { oldSlug: 'mpsc', targetSlug: 'mpsc-exams' },
  { oldSlug: 'ssc', targetSlug: 'ssc-exams' },
  { oldSlug: 'ibps', targetSlug: 'banking-exams' },
];

async function main() {
  for (const { oldSlug, targetSlug } of MERGE_MAP) {
    const oldCat = await prisma.category.findUnique({ where: { slug: oldSlug } });
    const targetCat = await prisma.category.findUnique({ where: { slug: targetSlug } });
    if (!oldCat || !targetCat) continue;

    await prisma.exam.updateMany({
      where: { categoryId: oldCat.id },
      data: { categoryId: targetCat.id },
    });
    await prisma.question.updateMany({
      where: { categoryId: oldCat.id },
      data: { categoryId: targetCat.id },
    });
    await prisma.subject.updateMany({
      where: { categoryId: oldCat.id },
      data: { categoryId: targetCat.id },
    });
    await prisma.category.delete({ where: { id: oldCat.id } });
    console.log(`Merged "${oldSlug}" -> "${targetSlug}" and removed duplicate.`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
