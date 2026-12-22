import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { createHash } from 'node:crypto';
import { prisma } from '@examprep/database';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

const pingWorker = new Worker(
  'system-ping',
  async (job) => {
    console.log(`[worker] Processed system-ping job ${job.id}`);
    return { ok: true, timestamp: new Date().toISOString() };
  },
  { connection, concurrency: 2 },
);

const importWorker = new Worker(
  'excel-import',
  async (job) => {
    const { batchId, config } = job.data as {
      batchId: string;
      config: {
        duplicateStrategy: 'SKIP' | 'UPDATE_VERSION' | 'IMPORT_SEPARATE' | 'REJECT_BATCH';
        defaultCategoryId?: string;
        defaultSubjectId?: string;
        defaultStatus?: 'DRAFT' | 'PUBLISHED';
      };
    };

    const start = Date.now();
    await prisma.importBatch.update({
      where: { id: batchId },
      data: { status: 'PROCESSING' },
    });

    const rows = await prisma.importRow.findMany({
      where: { batchId, status: 'PENDING' },
      orderBy: { rowNumber: 'asc' },
    });

    let importedRows = 0;
    let invalidRows = 0;
    let duplicateRows = 0;

    for (const row of rows) {
      const raw = row.rawJson as Record<string, string | number | undefined>;
      const qEn = String(raw.Question_EN ?? '').trim();
      const optA = String(raw.Option_A_EN ?? '').trim();
      const optB = String(raw.Option_B_EN ?? '').trim();
      const correct = String(raw.Correct_Answer ?? '').trim().toUpperCase();

      if (!qEn || !optA || !optB || !['A', 'B', 'C', 'D', 'E'].includes(correct)) {
        invalidRows++;
        await prisma.importError.create({
          data: {
            batchId,
            rowNumber: row.rowNumber,
            field: !qEn ? 'Question_EN' : 'Correct_Answer',
            message: 'Missing required question text, options, or valid Correct_Answer',
          },
        });
        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'INVALID' },
        });
        continue;
      }

      const contentHash = createHash('sha256')
        .update(`${qEn.toLowerCase()}::${optA}|${optB}`)
        .digest('hex');

      const existing = await prisma.questionVersion.findFirst({
        where: { contentHash },
      });

      if (existing && config.duplicateStrategy === 'SKIP') {
        duplicateRows++;
        await prisma.importRow.update({
          where: { id: row.id },
          data: { status: 'DUPLICATE' },
        });
        continue;
      }

      const question = await prisma.question.create({
        data: {
          externalRefId: raw.Question_ID ? String(raw.Question_ID) : null,
          categoryId: config.defaultCategoryId ?? null,
          subjectId: config.defaultSubjectId ?? null,
          publicationStatus: config.defaultStatus ?? 'DRAFT',
          versions: {
            create: {
              versionNumber: 1,
              contentHash,
              translations: {
                create: [{ language: 'en', questionText: qEn }],
              },
              options: {
                create: [
                  { optionKey: 'A', displayOrder: 0, translations: { create: [{ language: 'en', text: optA }] } },
                  { optionKey: 'B', displayOrder: 1, translations: { create: [{ language: 'en', text: optB }] } },
                ],
              },
              correctOptions: { create: { optionKey: correct } },
            },
          },
        },
      });

      importedRows++;
      await prisma.importRow.update({
        where: { id: row.id },
        data: { status: 'IMPORTED', questionId: question.id },
      });
    }

    await prisma.importBatch.update({
      where: { id: batchId },
      data: {
        status: 'COMPLETED',
        importedRows,
        invalidRows,
        duplicateRows,
        validRows: importedRows,
        durationMs: Date.now() - start,
      },
    });

    return { batchId, importedRows, invalidRows, duplicateRows };
  },
  { connection, concurrency: 2 },
);

const expiryQueue = new Queue('exam-expiry', { connection });
void expiryQueue.upsertJobScheduler(
  'expire-overdue-attempts',
  { every: 60_000 },
  { name: 'check-expired' },
);

const expiryWorker = new Worker(
  'exam-expiry',
  async () => {
    const now = new Date();
    const expired = await prisma.examAttempt.updateMany({
      where: {
        status: 'IN_PROGRESS',
        expiresAt: { lt: now },
      },
      data: { status: 'EXPIRED', submittedAt: now },
    });
    if (expired.count > 0) {
      console.log(`[worker] Expired ${expired.count} overdue exam attempts`);
    }
    return { expiredCount: expired.count };
  },
  { connection, concurrency: 1 },
);

async function shutdown() {
  console.log('[worker] Shutting down gracefully...');
  await pingWorker.close();
  await importWorker.close();
  await expiryWorker.close();
  await expiryQueue.close();
  await connection.quit();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('[worker] BullMQ workers started (system-ping, excel-import, exam-expiry)');
