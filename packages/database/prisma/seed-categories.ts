import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CATEGORIES = [
  {
    slug: 'mpsc-exams',
    name: 'MPSC Exams',
    description: 'Rajyaseva, Group B, Group C, PSI, STI, ASO.',
    displayOrder: 1,
  },
  {
    slug: 'ssc-exams',
    name: 'SSC Exams',
    description: 'SSC CGL, CHSL, MTS, GD, CPO.',
    displayOrder: 2,
  },
  {
    slug: 'railway-exams',
    name: 'Railway Exams',
    description: 'RRB NTPC, Group D, ALP.',
    displayOrder: 3,
  },
  {
    slug: 'banking-exams',
    name: 'Banking Exams',
    description: 'IBPS, SBI PO, Clerk, RBI.',
    displayOrder: 4,
  },
  {
    slug: 'police-bharti',
    name: 'Police Bharti',
    description: 'Maharashtra Police, SRPF, Police Constable.',
    displayOrder: 5,
  },
  {
    slug: 'current-affairs-gk',
    name: 'Current Affairs & GK',
    description: 'Daily Current Affairs, General Knowledge, History, Geography.',
    displayOrder: 6,
  },
];

async function main() {
  for (const cat of CATEGORIES) {
    const existing = await prisma.category.findUnique({
      where: { slug: cat.slug },
    });
    if (existing) {
      await prisma.categoryTranslation.upsert({
        where: {
          categoryId_language: { categoryId: existing.id, language: 'en' },
        },
        update: { name: cat.name, description: cat.description },
        create: {
          categoryId: existing.id,
          language: 'en',
          name: cat.name,
          description: cat.description,
        },
      });
      console.log(`Updated category: ${cat.name}`);
    } else {
      await prisma.category.create({
        data: {
          slug: cat.slug,
          displayOrder: cat.displayOrder,
          isFeatured: true,
          isEnabled: true,
          accessType: 'FREE',
          translations: {
            create: [
              {
                language: 'en',
                name: cat.name,
                description: cat.description,
              },
            ],
          },
        },
      });
      console.log(`Created category: ${cat.name}`);
    }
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
