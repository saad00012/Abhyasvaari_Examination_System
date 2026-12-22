import { z } from 'zod';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  preferredLanguage: z.enum(['en', 'mr', 'hi']).optional(),
  publicDisplayName: z.string().trim().min(2).max(60).optional(),
});

export const categoryCreateSchema = z.object({
  parentId: z.string().uuid().nullable().optional(),
  slug: z.string().trim().min(1).max(100),
  iconUrl: z.string().url().optional(),
  displayOrder: z.coerce.number().int().default(0),
  isFeatured: z.boolean().default(false),
  isEnabled: z.boolean().default(true),
  accessType: z.enum(['FREE', 'PREMIUM']).default('FREE'),
  translations: z
    .array(
      z.object({
        language: z.enum(['en', 'mr', 'hi']),
        name: z.string().trim().min(1).max(120),
        description: z.string().trim().max(500).optional(),
      }),
    )
    .min(1),
});

export const subjectCreateSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  slug: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(120),
});

export const topicCreateSchema = z.object({
  subjectId: z.string().uuid(),
  slug: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(120),
});

export const chapterCreateSchema = z.object({
  topicId: z.string().uuid(),
  slug: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(120),
});

export const questionOptionInputSchema = z.object({
  optionKey: z.enum(['A', 'B', 'C', 'D', 'E']),
  displayOrder: z.number().int().min(0),
  translations: z
    .array(
      z.object({
        language: z.enum(['en', 'mr', 'hi']),
        text: z.string().trim().min(1),
      }),
    )
    .min(1),
});

export const questionCreateSchema = z.object({
  externalRefId: z.string().trim().max(100).optional(),
  categoryId: z.string().uuid().nullable().optional(),
  subjectId: z.string().uuid().nullable().optional(),
  topicId: z.string().uuid().nullable().optional(),
  chapterId: z.string().uuid().nullable().optional(),
  examType: z.string().trim().max(100).optional(),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
  originalNumber: z.string().trim().max(30).optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
  defaultMarks: z.coerce.number().min(0).max(100).default(2),
  negativeMarks: z.coerce.number().min(0).max(100).default(0.5),
  source: z.string().trim().max(200).optional(),
  accessType: z.enum(['FREE', 'PREMIUM']).default('FREE'),
  tags: z.array(z.string().trim().min(1).max(50)).default([]),
  translations: z
    .array(
      z.object({
        language: z.enum(['en', 'mr', 'hi']),
        questionText: z.string().trim().min(1),
        explanationText: z.string().trim().optional(),
      }),
    )
    .min(1),
  options: z.array(questionOptionInputSchema).min(2).max(5),
  correctOptionKey: z.enum(['A', 'B', 'C', 'D', 'E']),
});

export const duplicateStrategySchema = z.enum([
  'SKIP',
  'UPDATE_VERSION',
  'IMPORT_SEPARATE',
  'REJECT_BATCH',
]);

export const importConfirmSchema = z.object({
  worksheetName: z.string().min(1),
  columnMapping: z.record(z.string(), z.string()),
  duplicateStrategy: duplicateStrategySchema.default('SKIP'),
  defaultCategoryId: z.string().uuid().optional(),
  defaultSubjectId: z.string().uuid().optional(),
  defaultStatus: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type QuestionCreateInput = z.infer<typeof questionCreateSchema>;
export type DuplicateStrategy = z.infer<typeof duplicateStrategySchema>;
export type ImportConfirmInput = z.infer<typeof importConfirmSchema>;

export const examCreateSchema = z.object({
  categoryId: z.string().uuid().nullable().optional(),
  slug: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  instructions: z.string().trim().max(5000).optional(),
  mode: z
    .enum(['PRACTICE', 'STANDARD', 'DAILY_QUIZ', 'PREVIOUS_YEAR', 'MOCK_TEST', 'CUSTOM', 'REVISION'])
    .default('STANDARD'),
  durationSeconds: z.coerce.number().int().min(60).max(36000),
  passingMarks: z.coerce.number().min(0).optional(),
  maxAttempts: z.coerce.number().int().min(1).nullable().optional(),
  accessType: z.enum(['FREE', 'PREMIUM']).default('FREE'),
  questionVersionIds: z.array(z.string().uuid()).default([]),
});

export const autoExamRuleSchema = z.object({
  categoryId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
  topicId: z.string().uuid().optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
  count: z.coerce.number().int().min(1).max(500),
});

export const answerSyncSchema = z.object({
  questionVersionId: z.string().uuid(),
  selectedOptionKey: z.enum(['A', 'B', 'C', 'D', 'E']).nullable(),
  isMarkedForReview: z.boolean().default(false),
  sequenceNumber: z.coerce.number().int().min(1),
  timeSpentSeconds: z.coerce.number().int().min(0).default(0),
});

export type ExamCreateInput = z.infer<typeof examCreateSchema>;
export type AutoExamRuleInput = z.infer<typeof autoExamRuleSchema>;
export type AnswerSyncInput = z.infer<typeof answerSyncSchema>;
