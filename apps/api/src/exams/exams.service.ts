import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { autoExamRuleSchema, examCreateSchema } from '@examprep/validation';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class ExamsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished() {
    return this.prisma.exam.findMany({
      where: { status: 'PUBLISHED' },
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getPublicInstructions(examId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: {
            sections: { orderBy: { displayOrder: 'asc' } },
            questions: {
              select: {
                sectionId: true,
                questionVersion: {
                  select: {
                    question: {
                      select: {
                        defaultMarks: true,
                        negativeMarks: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!exam || exam.status !== 'PUBLISHED') {
      throw new NotFoundException('Published exam not found');
    }

    const version = exam.versions[0];
    const eqList = version?.questions ?? [];
    const firstQ = eqList[0]?.questionVersion.question;
    const positiveMarks = firstQ ? Number(firstQ.defaultMarks) : 2;
    const negativeMarks = firstQ ? Number(firstQ.negativeMarks) : 0.5;

    const sectionStats = (version?.sections ?? []).map((sec) => {
      const secQs = eqList.filter((eq) => eq.sectionId === sec.id);
      const secMarks = secQs.reduce(
        (sum, eq) => sum + Number(eq.questionVersion.question.defaultMarks),
        0,
      );
      return {
        id: sec.id,
        title: sec.title,
        questionCount: secQs.length,
        marks: secMarks,
        durationSeconds: sec.durationSeconds,
      };
    });

    return {
      id: exam.id,
      slug: exam.slug,
      title: version?.title ?? exam.slug,
      description: version?.description ?? null,
      mode: exam.mode,
      durationSeconds: exam.durationSeconds,
      totalQuestions: exam.totalQuestions,
      maxMarks: Number(exam.maxMarks),
      passingMarks: Number(exam.passingMarks ?? 0),
      positiveMarks,
      negativeMarks,
      sections: sectionStats,
    };
  }

  async listAdmin() {
    return this.prisma.exam.findMany({
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(rawBody: unknown) {
    const input = examCreateSchema.parse(rawBody);

    const qVersions =
      input.questionVersionIds.length > 0
        ? await this.prisma.questionVersion.findMany({
            where: { id: { in: input.questionVersionIds } },
            include: { question: true },
          })
        : [];

    if (qVersions.length !== input.questionVersionIds.length) {
      throw new BadRequestException('One or more questionVersionIds do not exist');
    }

    const maxMarks = qVersions.reduce(
      (sum, qv) => sum + Number(qv.question.defaultMarks),
      0,
    );

    return this.prisma.exam.create({
      data: {
        categoryId: input.categoryId ?? null,
        slug: input.slug,
        mode: input.mode,
        status: 'DRAFT',
        durationSeconds: input.durationSeconds,
        totalQuestions: qVersions.length,
        maxMarks,
        passingMarks: input.passingMarks ?? null,
        maxAttempts: input.maxAttempts ?? null,
        accessType: input.accessType,
        versions: {
          create: {
            versionNumber: 1,
            title: input.title,
            description: input.description ?? null,
            instructions: input.instructions ?? null,
            questions: {
              create: input.questionVersionIds.map((qvId, idx) => ({
                questionVersionId: qvId,
                displayOrder: idx + 1,
              })),
            },
          },
        },
      },
      include: { versions: true },
    });
  }

  async updateExamMeta(
    examId: string,
    body: {
      title?: string;
      description?: string | null;
      categoryId?: string | null;
      mode?: string;
      durationSeconds?: number;
      passingMarks?: number | null;
    },
  ) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!exam) throw new NotFoundException('Exam not found');

    const examData: Record<string, unknown> = {};
    if (body.categoryId !== undefined) examData.categoryId = body.categoryId || null;
    if (body.mode) examData.mode = body.mode;
    if (body.durationSeconds && body.durationSeconds > 0) {
      examData.durationSeconds = Math.round(body.durationSeconds);
    }
    if (body.passingMarks !== undefined) examData.passingMarks = body.passingMarks;

    if (Object.keys(examData).length > 0) {
      await this.prisma.exam.update({ where: { id: examId }, data: examData });
    }

    const latestVersion = exam.versions[0];
    if (latestVersion && (body.title !== undefined || body.description !== undefined)) {
      await this.prisma.examVersion.update({
        where: { id: latestVersion.id },
        data: {
          ...(body.title !== undefined ? { title: body.title.trim() } : {}),
          ...(body.description !== undefined
            ? { description: body.description?.trim() || null }
            : {}),
        },
      });
    }

    return this.getExamWithQuestions(examId);
  }

  async selectQuestionsByRule(rawBody: unknown) {
    const rule = autoExamRuleSchema.parse(rawBody);
    const where: Record<string, unknown> = {
      publicationStatus: 'PUBLISHED',
      deletedAt: null,
    };
    if (rule.categoryId) where.categoryId = rule.categoryId;
    if (rule.subjectId) where.subjectId = rule.subjectId;
    if (rule.topicId) where.topicId = rule.topicId;
    if (rule.difficulty) where.difficulty = rule.difficulty;

    const matching = await this.prisma.question.findMany({
      where,
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
      take: rule.count,
    });

    if (matching.length < rule.count) {
      throw new BadRequestException(
        `Insufficient published questions: requested ${rule.count}, available ${matching.length}`,
      );
    }

    return matching
      .map((q) => q.versions[0]?.id)
      .filter((id): id is string => Boolean(id));
  }

  async publish(examId: string) {
    const exam = await this.prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundException('Exam not found');

    return this.prisma.exam.update({
      where: { id: examId },
      data: { status: 'PUBLISHED' },
    });
  }

  async unpublish(examId: string) {
    const exam = await this.prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundException('Exam not found');

    return this.prisma.exam.update({
      where: { id: examId },
      data: { status: 'DRAFT' },
    });
  }

  async deleteExam(examId: string) {
    const exam = await this.prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundException('Exam not found');

    await this.prisma.exam.delete({ where: { id: examId } });
    return { deleted: true };
  }

  async getExamWithQuestions(examId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        category: { include: { translations: true } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: {
            sections: { orderBy: { displayOrder: 'asc' } },
            questions: {
              orderBy: { displayOrder: 'asc' },
              include: {
                section: true,
                questionVersion: {
                  include: {
                    translations: true,
                    question: true,
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!exam) throw new NotFoundException('Exam not found');
    return exam;
  }

  async createSection(
    examId: string,
    body: {
      title: string;
      durationMinutes?: number;
      positiveMarks?: number;
      negativeMarks?: number;
    },
  ) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: { sections: true },
        },
      },
    });
    if (!exam || !exam.versions[0]) {
      throw new NotFoundException('Exam or version not found');
    }

    const version = exam.versions[0];
    const nextOrder =
      version.sections.reduce((m, s) => Math.max(m, s.displayOrder), 0) + 1;

    await this.prisma.examSection.create({
      data: {
        examVersionId: version.id,
        title: body.title.trim(),
        displayOrder: nextOrder,
        durationSeconds:
          body.durationMinutes && body.durationMinutes > 0
            ? Math.round(body.durationMinutes * 60)
            : null,
        positiveMarks: body.positiveMarks ?? null,
        negativeMarks: body.negativeMarks ?? null,
      },
    });

    return this.getExamWithQuestions(examId);
  }

  async deleteSection(examId: string, sectionId: string) {
    await this.prisma.examQuestion.updateMany({
      where: { sectionId },
      data: { sectionId: null },
    });
    await this.prisma.examSection.delete({ where: { id: sectionId } });
    return this.getExamWithQuestions(examId);
  }

  async addQuestionsToExam(
    examId: string,
    questionVersionIds: string[],
    sectionId?: string | null,
  ) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: { questions: true },
        },
      },
    });
    if (!exam || !exam.versions[0]) {
      throw new NotFoundException('Exam or version not found');
    }

    const version = exam.versions[0];
    const existingIds = new Set(version.questions.map((q) => q.questionVersionId));
    const toAdd = questionVersionIds.filter((id) => !existingIds.has(id));

    let nextOrder =
      version.questions.reduce((max, q) => Math.max(max, q.displayOrder), 0) + 1;

    for (const qvId of toAdd) {
      await this.prisma.examQuestion.create({
        data: {
          examVersionId: version.id,
          sectionId: sectionId ?? null,
          questionVersionId: qvId,
          displayOrder: nextOrder++,
        },
      });
    }

    const updatedQuestions = await this.prisma.examQuestion.findMany({
      where: { examVersionId: version.id },
      include: { questionVersion: { include: { question: true } } },
    });

    const maxMarks = updatedQuestions.reduce(
      (sum, eq) => sum + Number(eq.questionVersion.question.defaultMarks),
      0,
    );

    await this.prisma.exam.update({
      where: { id: examId },
      data: { totalQuestions: updatedQuestions.length, maxMarks },
    });

    return this.getExamWithQuestions(examId);
  }

  async removeQuestionFromExam(examId: string, questionVersionId: string) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!exam || !exam.versions[0]) {
      throw new NotFoundException('Exam or version not found');
    }

    await this.prisma.examQuestion.deleteMany({
      where: { examVersionId: exam.versions[0].id, questionVersionId },
    });

    const remaining = await this.prisma.examQuestion.findMany({
      where: { examVersionId: exam.versions[0].id },
      include: { questionVersion: { include: { question: true } } },
    });

    const maxMarks = remaining.reduce(
      (sum, eq) => sum + Number(eq.questionVersion.question.defaultMarks),
      0,
    );

    await this.prisma.exam.update({
      where: { id: examId },
      data: { totalQuestions: remaining.length, maxMarks },
    });

    return this.getExamWithQuestions(examId);
  }

  async importQuestionsToExam(
    examId: string,
    actorId: string,
    items: Array<{
      questionText: string;
      questionMr?: string;
      questionHi?: string;
      optionA: string;
      optionB: string;
      optionC?: string;
      optionD?: string;
      correctOptionKey: 'A' | 'B' | 'C' | 'D';
      marks?: number;
      negativeMarks?: number;
      explanationText?: string;
      sectionName?: string;
    }>,
    sectionId?: string | null,
  ) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: { questions: true, sections: true },
        },
      },
    });
    if (!exam || !exam.versions[0]) {
      throw new NotFoundException('Exam or version not found');
    }

    const version = exam.versions[0];
    let nextOrder =
      version.questions.reduce((max, q) => Math.max(max, q.displayOrder), 0) + 1;

    const sectionByLowerName = new Map<string, string>(
      version.sections.map((s) => [s.title.trim().toLowerCase(), s.id]),
    );
    let nextSectionOrder =
      version.sections.reduce((max, s) => Math.max(max, s.displayOrder), 0) + 1;

    await this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        let resolvedSectionId: string | null = sectionId ?? null;
        const secName = item.sectionName?.trim();
        if (secName) {
          const key = secName.toLowerCase();
          const existingSecId = sectionByLowerName.get(key);
          if (existingSecId) {
            resolvedSectionId = existingSecId;
          } else {
            const createdSec = await tx.examSection.create({
              data: {
                examVersionId: version.id,
                title: secName,
                displayOrder: nextSectionOrder++,
              },
            });
            sectionByLowerName.set(key, createdSec.id);
            resolvedSectionId = createdSec.id;
          }
        }
        const translations = [
          {
            language: 'en',
            questionText: item.questionText.trim(),
            explanationText: item.explanationText?.trim() || null,
          },
        ];
        if (item.questionMr?.trim()) {
          translations.push({
            language: 'mr',
            questionText: item.questionMr.trim(),
            explanationText: null,
          });
        }
        if (item.questionHi?.trim()) {
          translations.push({
            language: 'hi',
            questionText: item.questionHi.trim(),
            explanationText: null,
          });
        }

        const options = [
          { optionKey: 'A', displayOrder: 0, translations: { create: [{ language: 'en', text: item.optionA.trim() }] } },
          { optionKey: 'B', displayOrder: 1, translations: { create: [{ language: 'en', text: item.optionB.trim() }] } },
        ];
        if (item.optionC?.trim()) {
          options.push({ optionKey: 'C', displayOrder: 2, translations: { create: [{ language: 'en', text: item.optionC.trim() }] } });
        }
        if (item.optionD?.trim()) {
          options.push({ optionKey: 'D', displayOrder: 3, translations: { create: [{ language: 'en', text: item.optionD.trim() }] } });
        }

        const q = await tx.question.create({
          data: {
            categoryId: exam.categoryId,
            defaultMarks: item.marks ?? 2,
            negativeMarks: item.negativeMarks ?? 0.5,
            publicationStatus: 'PUBLISHED',
            reviewStatus: 'APPROVED',
            createdBy: actorId,
            versions: {
              create: {
                versionNumber: 1,
                createdBy: actorId,
                translations: { create: translations },
                options: { create: options },
                correctOptions: { create: { optionKey: item.correctOptionKey } },
              },
            },
          },
          include: { versions: true },
        });

        const qvId = q.versions[0]?.id;
        if (qvId) {
          await tx.examQuestion.create({
            data: {
              examVersionId: version.id,
              sectionId: resolvedSectionId,
              questionVersionId: qvId,
              displayOrder: nextOrder++,
            },
          });
        }
      }

      const allEq = await tx.examQuestion.findMany({
        where: { examVersionId: version.id },
        include: { questionVersion: { include: { question: true } } },
      });

      const maxMarks = allEq.reduce(
        (sum, eq) => sum + Number(eq.questionVersion.question.defaultMarks),
        0,
      );

      await tx.exam.update({
        where: { id: examId },
        data: { totalQuestions: allEq.length, maxMarks },
      });
    });

    return this.getExamWithQuestions(examId);
  }
}
