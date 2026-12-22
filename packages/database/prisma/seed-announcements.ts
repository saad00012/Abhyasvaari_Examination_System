import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ANNOUNCEMENTS = [
  {
    title: 'MPSC Rajyaseva Prelims Mock Test is Live!',
    body: 'Practice History, Polity, Geography & Economy with section-wise timers and instant answer explanations.',
    priority: 'HIGH',
  },
  {
    title: 'New Mock Tests Added: SSC CGL, RRB NTPC & IBPS PO',
    body: 'Fresh 12-question mock tests with negative marking and live leaderboards are now published under Exams.',
    priority: 'NORMAL',
  },
  {
    title: 'Maharashtra Police Bharti Practice Test Available',
    body: 'Prepare for Police Constable recruitment with Maharashtra GK, basic maths, and instant performance reports.',
    priority: 'NORMAL',
  },
  {
    title: 'Daily Current Affairs & Question of the Day',
    body: 'Check the Home dashboard every day for a new practice MCQ and daily revision quiz.',
    priority: 'NORMAL',
  },
];

async function main() {
  // Remove old placeholder test announcement if present
  const removed = await prisma.announcement.deleteMany({
    where: {
      title: { in: ['test title', 'Test Title', 'test'] },
    },
  });
  if (removed.count > 0) {
    console.log(`Removed ${removed.count} placeholder announcement(s).`);
  }

  for (const ann of ANNOUNCEMENTS) {
    const existing = await prisma.announcement.findFirst({
      where: { title: ann.title },
    });
    if (existing) {
      console.log(`Skipped (already exists): ${ann.title}`);
      continue;
    }
    await prisma.announcement.create({
      data: {
        title: ann.title,
        body: ann.body,
        priority: ann.priority,
      },
    });
    console.log(`Created announcement: ${ann.title}`);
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
