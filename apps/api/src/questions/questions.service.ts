import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { QuestionCreateInput, questionCreateSchema } from '@examprep/validation';
import { PrismaService } from '../common/prisma.service';

@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  computeContentHash(input: QuestionCreateInput): string {
    const enText =
      input.translations.find((t) => t.language === 'en')?.questionText ??
      input.translations[0]?.questionText ??
      '';
    const normalized = enText.toLowerCase().replace(/\s+/g, ' ').trim();
    const opts = input.options
      .map((o) => `${o.optionKey}:${o.translations[0]?.text ?? ''}`)
      .join('|');
    return createHash('sha256').update(`${normalized}::${opts}`).digest('hex');
  }

  async list(params: {
    page: number;
    limit: number;
    search?: string;
    categoryId?: string;
    subjectId?: string;
    topicId?: string;
    status?: string;
  }) {
    const where: Record<string, unknown> = { deletedAt: null };
    if (params.categoryId) where.categoryId = params.categoryId;
    if (params.subjectId) where.subjectId = params.subjectId;
    if (params.topicId) where.topicId = params.topicId;
    if (params.status) where.publicationStatus = params.status;
    if (params.search) {
      where.OR = [
        { externalRefId: { contains: params.search, mode: 'insensitive' } },
        {
          versions: {
            some: {
              translations: {
                some: {
                  questionText: { contains: params.search, mode: 'insensitive' },
                },
              },
            },
          },
        },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.question.findMany({
        where,
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
            include: {
              translations: true,
              options: { include: { translations: true } },
              correctOptions: true,
            },
          },
        },
      }),
      this.prisma.question.count({ where }),
    ]);

    return {
      items,
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.ceil(total / params.limit),
    };
  }

  async create(rawBody: unknown, actorId: string) {
    const input = questionCreateSchema.parse(rawBody);
    const hasCorrect = input.options.some(
      (o) => o.optionKey === input.correctOptionKey,
    );
    if (!hasCorrect) {
      throw new BadRequestException(
        `Correct option ${input.correctOptionKey} is not present in options`,
      );
    }

    const contentHash = this.computeContentHash(input);

    return this.prisma.question.create({
      data: {
        externalRefId: input.externalRefId ?? null,
        categoryId: input.categoryId ?? null,
        subjectId: input.subjectId ?? null,
        topicId: input.topicId ?? null,
        chapterId: input.chapterId ?? null,
        examType: input.examType ?? null,
        year: input.year ?? null,
        originalNumber: input.originalNumber ?? null,
        difficulty: input.difficulty,
        defaultMarks: input.defaultMarks,
        negativeMarks: input.negativeMarks,
        source: input.source ?? null,
        accessType: input.accessType,
        createdBy: actorId,
        versions: {
          create: {
            versionNumber: 1,
            contentHash,
            createdBy: actorId,
            translations: { create: input.translations },
            options: {
              create: input.options.map((o) => ({
                optionKey: o.optionKey,
                displayOrder: o.displayOrder,
                translations: { create: o.translations },
              })),
            },
            correctOptions: {
              create: { optionKey: input.correctOptionKey },
            },
          },
        },
      },
      include: { versions: true },
    });
  }

  async createNewVersion(questionId: string, rawBody: unknown, actorId: string) {
    const existing = await this.prisma.question.findUnique({
      where: { id: questionId },
    });
    if (!existing) throw new NotFoundException('Question not found');

    const input = questionCreateSchema.parse(rawBody);
    const nextVersion = existing.currentVersion + 1;
    const contentHash = this.computeContentHash(input);

    return this.prisma.$transaction(async (tx) => {
      await tx.questionVersion.create({
        data: {
          questionId,
          versionNumber: nextVersion,
          contentHash,
          createdBy: actorId,
          translations: { create: input.translations },
          options: {
            create: input.options.map((o) => ({
              optionKey: o.optionKey,
              displayOrder: o.displayOrder,
              translations: { create: o.translations },
            })),
          },
          correctOptions: {
            create: { optionKey: input.correctOptionKey },
          },
        },
      });

      return tx.question.update({
        where: { id: questionId },
        data: {
          currentVersion: nextVersion,
          difficulty: input.difficulty,
          defaultMarks: input.defaultMarks,
          negativeMarks: input.negativeMarks,
        },
        include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
      });
    });
  }

  async transitionReview(
    questionId: string,
    targetStatus: 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'PUBLISHED',
    actorId: string,
  ) {
    const q = await this.prisma.question.findUnique({ where: { id: questionId } });
    if (!q) throw new NotFoundException('Question not found');

    const data: Record<string, unknown> = { reviewStatus: targetStatus };
    if (targetStatus === 'APPROVED' || targetStatus === 'REJECTED') {
      data.reviewedBy = actorId;
    }
    if (targetStatus === 'PUBLISHED') {
      if (q.reviewStatus !== 'APPROVED') {
        throw new BadRequestException('Question must be APPROVED before publishing');
      }
      data.publicationStatus = 'PUBLISHED';
    }

    return this.prisma.question.update({ where: { id: questionId }, data });
  }

  async bulkImportToTopic(
    actorId: string,
    params: {
      categoryId?: string | null;
      subjectId?: string | null;
      topicId?: string | null;
      publicationStatus?: 'DRAFT' | 'PUBLISHED';
      items: Array<{
        questionText: string;
        optionA: string;
        optionB: string;
        optionC?: string;
        optionD?: string;
        correctOptionKey: 'A' | 'B' | 'C' | 'D';
        marks?: number;
        negativeMarks?: number;
        explanationText?: string;
      }>;
    },
  ) {
    const pubStatus = params.publicationStatus ?? 'PUBLISHED';
    const revStatus = pubStatus === 'PUBLISHED' ? 'APPROVED' : 'DRAFT';

    let importedCount = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const item of params.items) {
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

        await tx.question.create({
          data: {
            categoryId: params.categoryId ?? null,
            subjectId: params.subjectId ?? null,
            topicId: params.topicId ?? null,
            defaultMarks: item.marks ?? 2,
            negativeMarks: item.negativeMarks ?? 0.5,
            publicationStatus: pubStatus,
            reviewStatus: revStatus,
            createdBy: actorId,
            versions: {
              create: {
                versionNumber: 1,
                createdBy: actorId,
                translations: {
                  create: [
                    {
                      language: 'en',
                      questionText: item.questionText.trim(),
                      explanationText: item.explanationText?.trim() || null,
                    },
                  ],
                },
                options: { create: options },
                correctOptions: { create: { optionKey: item.correctOptionKey } },
              },
            },
          },
        });
        importedCount++;
      }
    });

    return { importedCount };
  }

  async softDelete(id: string, actorId: string) {
    const existing = await this.prisma.question.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Question not found');
    }

    await this.prisma.question.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        publicationStatus: 'ARCHIVED',
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'QUESTION_DELETED',
        resourceType: 'questions',
        resourceId: id,
      },
    });

    return { deleted: true };
  }
}
