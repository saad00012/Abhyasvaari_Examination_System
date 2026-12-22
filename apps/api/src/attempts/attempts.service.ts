import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttemptStatus } from '@examprep/shared-types';
import { assertAttemptTransition, evaluateAttempt } from '@examprep/exam-engine';
import { answerSyncSchema } from '@examprep/validation';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class AttemptsService {
  constructor(private readonly prisma: PrismaService) {}

  async startAttempt(examId: string, userId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: {
            questions: { orderBy: { displayOrder: 'asc' } },
          },
        },
      },
    });

    if (!exam || exam.status !== 'PUBLISHED') {
      throw new NotFoundException('Published exam not found');
    }

    const version = exam.versions[0];
    if (!version) {
      throw new BadRequestException('Exam has no active version');
    }

    if (exam.maxAttempts) {
      const count = await this.prisma.examAttempt.count({
        where: { examId, userId },
      });
      if (count >= exam.maxAttempts) {
        throw new ForbiddenException('Maximum attempt limit reached');
      }
    }

    const now = new Date();
    // Resume existing active IN_PROGRESS attempt if not expired
    const existingActive = await this.prisma.examAttempt.findFirst({
      where: {
        examId,
        userId,
        status: AttemptStatus.IN_PROGRESS,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { startedAt: 'desc' },
    });

    if (existingActive) {
      return this.getAttemptState(existingActive.id, userId);
    }

    const expiresAt = new Date(now.getTime() + exam.durationSeconds * 1000);

    const attempt = await this.prisma.examAttempt.create({
      data: {
        userId,
        examId,
        examVersionId: version.id,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: now,
        expiresAt,
        questions: {
          createMany: {
            data: version.questions.map((eq) => ({
              questionVersionId: eq.questionVersionId,
              displayOrder: eq.displayOrder,
              optionOrderJson: ['A', 'B', 'C', 'D'],
            })),
          },
        },
      },
    });

    return this.getAttemptState(attempt.id, userId);
  }

  async getAttemptState(attemptId: string, userId: string) {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        questions: { orderBy: { displayOrder: 'asc' } },
        answers: true,
        examVersion: {
          include: {
            sections: { orderBy: { displayOrder: 'asc' } },
            questions: { select: { questionVersionId: true, sectionId: true } },
          },
        },
      },
    });

    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.userId !== userId) throw new ForbiddenException('Access denied');

    const qVersionIds = attempt.questions.map((q) => q.questionVersionId);
    const qVersions = await this.prisma.questionVersion.findMany({
      where: { id: { in: qVersionIds } },
      select: {
        id: true,
        question: {
          select: {
            defaultMarks: true,
            negativeMarks: true,
          },
        },
        translations: {
          select: {
            language: true,
            questionText: true,
            // NEVER select explanationText during active attempt
          },
        },
        options: {
          orderBy: { displayOrder: 'asc' },
          select: {
            optionKey: true,
            translations: { select: { language: true, text: true } },
          },
        },
        // NEVER select correctOptions during active attempt
      },
    });

    const qMap = new Map(qVersions.map((qv) => [qv.id, qv]));
    const now = Date.now();
    const remainingSeconds = attempt.expiresAt
      ? Math.max(0, Math.floor((attempt.expiresAt.getTime() - now) / 1000))
      : 0;

    const secByQv = new Map(
      attempt.examVersion.questions.map((eq) => [eq.questionVersionId, eq.sectionId]),
    );

    return {
      attemptId: attempt.id,
      status: attempt.status,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      remainingSeconds,
      sections: attempt.examVersion.sections,
      questions: attempt.questions.map((aq) => ({
        displayOrder: aq.displayOrder,
        questionVersionId: aq.questionVersionId,
        sectionId: secByQv.get(aq.questionVersionId) ?? null,
        question: qMap.get(aq.questionVersionId) ?? null,
      })),
      answers: attempt.answers,
    };
  }

  async syncAnswer(attemptId: string, userId: string, rawBody: unknown) {
    const input = answerSyncSchema.parse(rawBody);
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.userId !== userId) throw new ForbiddenException('Access denied');
    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new BadRequestException('Attempt is no longer active');
    }
    if (attempt.expiresAt && Date.now() > attempt.expiresAt.getTime()) {
      throw new BadRequestException('Attempt has expired');
    }

    const existing = await this.prisma.attemptAnswer.findUnique({
      where: {
        attemptId_questionVersionId: {
          attemptId,
          questionVersionId: input.questionVersionId,
        },
      },
    });

    if (existing && input.sequenceNumber <= existing.sequenceNumber) {
      return existing; // Ignore stale update
    }

    return this.prisma.attemptAnswer.upsert({
      where: {
        attemptId_questionVersionId: {
          attemptId,
          questionVersionId: input.questionVersionId,
        },
      },
      update: {
        selectedOptionKey: input.selectedOptionKey,
        isMarkedForReview: input.isMarkedForReview,
        sequenceNumber: input.sequenceNumber,
        timeSpentSeconds: input.timeSpentSeconds,
      },
      create: {
        attemptId,
        questionVersionId: input.questionVersionId,
        selectedOptionKey: input.selectedOptionKey,
        isMarkedForReview: input.isMarkedForReview,
        sequenceNumber: input.sequenceNumber,
        timeSpentSeconds: input.timeSpentSeconds,
      },
    });
  }

  async submitAttempt(attemptId: string, userId: string) {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: { results: true },
    });

    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.userId !== userId) throw new ForbiddenException('Access denied');

    // Idempotent: if already evaluated, return existing result
    if (
      attempt.status === AttemptStatus.EVALUATED ||
      attempt.status === AttemptStatus.SUBMITTED
    ) {
      if (attempt.results[0]) return attempt.results[0];
    }

    assertAttemptTransition(
      attempt.status as AttemptStatus,
      AttemptStatus.SUBMITTING,
    );

    return this.prisma.$transaction(async (tx) => {
      await tx.examAttempt.update({
        where: { id: attemptId },
        data: { status: AttemptStatus.SUBMITTING },
      });

      const [attemptQuestions, answers] = await Promise.all([
        tx.attemptQuestion.findMany({ where: { attemptId } }),
        tx.attemptAnswer.findMany({ where: { attemptId } }),
      ]);

      const qVersions = await tx.questionVersion.findMany({
        where: { id: { in: attemptQuestions.map((aq) => aq.questionVersionId) } },
        include: { correctOptions: true, question: true },
      });

      const answerMap = new Map(answers.map((a) => [a.questionVersionId, a]));
      const qvMap = new Map(qVersions.map((qv) => [qv.id, qv]));

      const evaluatable = attemptQuestions.map((aq) => {
        const qv = qvMap.get(aq.questionVersionId);
        const ans = answerMap.get(aq.questionVersionId);
        return {
          questionVersionId: aq.questionVersionId,
          correctOptionKeys: qv?.correctOptions.map((c) => c.optionKey) ?? [],
          positiveMarks: Number(qv?.question.defaultMarks ?? 2),
          negativeMarks: Number(qv?.question.negativeMarks ?? 0.5),
          selectedOptionKey: ans?.selectedOptionKey ?? null,
        };
      });

      const summary = evaluateAttempt(evaluatable);
      const timeTakenSec = Math.max(
        0,
        Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000),
      );

      const result = await tx.result.create({
        data: {
          attemptId,
          score: summary.score,
          maxScore: summary.maxScore,
          percentage: summary.percentage,
          accuracy: summary.accuracy,
          correctCount: summary.correctCount,
          incorrectCount: summary.incorrectCount,
          unansweredCount: summary.unansweredCount,
          timeTakenSec,
        },
      });

      await tx.examAttempt.update({
        where: { id: attemptId },
        data: {
          status: AttemptStatus.EVALUATED,
          submittedAt: new Date(),
        },
      });

      // Auto-populate Mistake Notebook
      for (const aq of attemptQuestions) {
        const qv = qvMap.get(aq.questionVersionId);
        const ans = answerMap.get(aq.questionVersionId);
        if (!qv || !ans?.selectedOptionKey) continue;

        const isCorrect = qv.correctOptions.some(
          (c) => c.optionKey === ans.selectedOptionKey,
        );

        if (isCorrect) {
          await tx.mistakeNotebook.updateMany({
            where: { userId, questionId: qv.questionId },
            data: { isMastered: true, lastCorrect: new Date() },
          });
        } else {
          await tx.mistakeNotebook.upsert({
            where: {
              userId_questionId: { userId, questionId: qv.questionId },
            },
            update: {
              incorrectCount: { increment: 1 },
              lastIncorrect: new Date(),
              isMastered: false,
            },
            create: {
              userId,
              questionId: qv.questionId,
              incorrectCount: 1,
              lastIncorrect: new Date(),
              isMastered: false,
            },
          });
        }
      }

      // Record daily study streak
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      await tx.studyStreak.upsert({
        where: { userId_activityDate: { userId, activityDate: today } },
        update: { testsCount: { increment: 1 } },
        create: { userId, activityDate: today, testsCount: 1 },
      });

      return result;
    }, { timeout: 20000 });
  }

  async getResult(attemptId: string, userId: string) {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        results: true,
        answers: true,
        questions: true,
        examVersion: {
          include: {
            sections: { orderBy: { displayOrder: 'asc' } },
            questions: true,
          },
        },
      },
    });
    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.userId !== userId) throw new ForbiddenException('Access denied');
    if (!attempt.results[0]) {
      throw new BadRequestException('Result is not yet available');
    }

    const sections = attempt.examVersion.sections;
    const sectionBreakdown: Array<{
      sectionId: string;
      title: string;
      totalQuestions: number;
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
      score: number;
      maxScore: number;
      accuracy: number;
    }> = [];

    if (sections.length > 0) {
      const eqSectionMap = new Map(
        attempt.examVersion.questions.map((eq) => [eq.questionVersionId, eq.sectionId]),
      );
      const answerMap = new Map(
        attempt.answers.map((a) => [a.questionVersionId, a.selectedOptionKey]),
      );
      const qVersions = await this.prisma.questionVersion.findMany({
        where: { id: { in: attempt.questions.map((aq) => aq.questionVersionId) } },
        include: {
          correctOptions: true,
          question: { select: { defaultMarks: true, negativeMarks: true } },
        },
      });
      const qvMap = new Map(qVersions.map((qv) => [qv.id, qv]));

      const buckets = new Map<
        string,
        {
          title: string;
          totalQuestions: number;
          correctCount: number;
          incorrectCount: number;
          unansweredCount: number;
          score: number;
          maxScore: number;
        }
      >();

      for (const sec of sections) {
        buckets.set(sec.id, {
          title: sec.title,
          totalQuestions: 0,
          correctCount: 0,
          incorrectCount: 0,
          unansweredCount: 0,
          score: 0,
          maxScore: 0,
        });
      }

      for (const aq of attempt.questions) {
        const secId = eqSectionMap.get(aq.questionVersionId) ?? '__other__';
        if (!buckets.has(secId)) {
          buckets.set(secId, {
            title: 'Other',
            totalQuestions: 0,
            correctCount: 0,
            incorrectCount: 0,
            unansweredCount: 0,
            score: 0,
            maxScore: 0,
          });
        }
        const bucket = buckets.get(secId)!;
        const qv = qvMap.get(aq.questionVersionId);
        const posMarks = Number(qv?.question.defaultMarks ?? 2);
        const negMarks = Number(qv?.question.negativeMarks ?? 0.5);
        const selected = answerMap.get(aq.questionVersionId) ?? null;

        bucket.totalQuestions += 1;
        bucket.maxScore += posMarks;

        if (!selected) {
          bucket.unansweredCount += 1;
        } else {
          const isCorrect =
            qv?.correctOptions.some((c) => c.optionKey === selected) ?? false;
          if (isCorrect) {
            bucket.correctCount += 1;
            bucket.score += posMarks;
          } else {
            bucket.incorrectCount += 1;
            bucket.score -= negMarks;
          }
        }
      }

      for (const [secId, b] of buckets.entries()) {
        if (secId === '__other__' && b.totalQuestions === 0) continue;
        const attempted = b.correctCount + b.incorrectCount;
        sectionBreakdown.push({
          sectionId: secId,
          title: b.title,
          totalQuestions: b.totalQuestions,
          correctCount: b.correctCount,
          incorrectCount: b.incorrectCount,
          unansweredCount: b.unansweredCount,
          score: Math.round(b.score * 100) / 100,
          maxScore: Math.round(b.maxScore * 100) / 100,
          accuracy:
            attempted > 0
              ? Math.round((b.correctCount / attempted) * 10000) / 100
              : 0,
        });
      }
    }

    let computedRank = attempt.results[0].rank;
    if (computedRank === null) {
      const higherCount = await this.prisma.result.count({
        where: {
          attempt: { examId: attempt.examId, status: 'EVALUATED' },
          score: { gt: attempt.results[0].score },
        },
      });
      computedRank = higherCount + 1;
    }

    return {
      ...attempt.results[0],
      examId: attempt.examId,
      rank: computedRank,
      sectionBreakdown,
    };
  }

  async getReview(attemptId: string, userId: string) {
    const attempt = await this.prisma.examAttempt.findUnique({
      where: { id: attemptId },
      include: {
        questions: { orderBy: { displayOrder: 'asc' } },
        answers: true,
        results: true,
      },
    });
    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.userId !== userId) throw new ForbiddenException('Access denied');
    if (attempt.status !== AttemptStatus.EVALUATED) {
      throw new BadRequestException('Answer review is only available after evaluation');
    }

    const qVersionIds = attempt.questions.map((q) => q.questionVersionId);
    const qVersions = await this.prisma.questionVersion.findMany({
      where: { id: { in: qVersionIds } },
      include: {
        translations: true,
        options: { orderBy: { displayOrder: 'asc' }, include: { translations: true } },
        correctOptions: true,
        question: { select: { id: true, subjectId: true } },
      },
    });

    const qMap = new Map(qVersions.map((qv) => [qv.id, qv]));
    const ansMap = new Map(attempt.answers.map((a) => [a.questionVersionId, a]));

    return {
      attemptId: attempt.id,
      result: attempt.results[0] ?? null,
      items: attempt.questions.map((aq) => {
        const qv = qMap.get(aq.questionVersionId);
        const ans = ansMap.get(aq.questionVersionId);
        return {
          displayOrder: aq.displayOrder,
          questionId: qv?.question.id ?? null,
          questionVersionId: aq.questionVersionId,
          translations: qv?.translations ?? [],
          options: qv?.options ?? [],
          correctOptionKeys: qv?.correctOptions.map((c) => c.optionKey) ?? [],
          selectedOptionKey: ans?.selectedOptionKey ?? null,
        };
      }),
    };
  }
}
