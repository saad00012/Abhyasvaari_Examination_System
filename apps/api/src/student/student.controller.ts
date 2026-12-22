import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma.service';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { AuthUser, CurrentUser } from '../auth/decorators';

interface StudyProgressState {
  readMaterialIds: string[];
  streakDays: number;
  lastReadDate: string | null;
}

interface UserPrefsState {
  targetCategoryId: string | null;
  qualification: string | null;
  district: string | null;
}

function getTodayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayUtc(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function parseStudyProgress(raw: unknown): StudyProgressState {
  if (!raw || typeof raw !== 'object') {
    return { readMaterialIds: [], streakDays: 0, lastReadDate: null };
  }
  const obj = raw as Record<string, unknown>;
  const readMaterialIds = Array.isArray(obj.readMaterialIds)
    ? obj.readMaterialIds.filter((x): x is string => typeof x === 'string')
    : [];
  const streakDays =
    typeof obj.streakDays === 'number' && Number.isFinite(obj.streakDays)
      ? obj.streakDays
      : 0;
  const lastReadDate =
    typeof obj.lastReadDate === 'string' ? obj.lastReadDate : null;
  return { readMaterialIds, streakDays, lastReadDate };
}

function parseUserPrefs(raw: unknown): UserPrefsState {
  if (!raw || typeof raw !== 'object') {
    return { targetCategoryId: null, qualification: null, district: null };
  }
  const obj = raw as Record<string, unknown>;
  return {
    targetCategoryId:
      typeof obj.targetCategoryId === 'string' && obj.targetCategoryId.trim()
        ? obj.targetCategoryId.trim()
        : null,
    qualification:
      typeof obj.qualification === 'string' && obj.qualification.trim()
        ? obj.qualification.trim()
        : null,
    district:
      typeof obj.district === 'string' && obj.district.trim()
        ? obj.district.trim()
        : null,
  };
}

@ApiTags('Student')
@Controller()
export class StudentController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('student/bookmarks')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async listBookmarks(@CurrentUser() user: AuthUser) {
    const data = await this.prisma.bookmark.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        question: {
          include: {
            versions: {
              orderBy: { versionNumber: 'desc' },
              take: 1,
              include: {
                translations: true,
                options: { orderBy: { displayOrder: 'asc' }, include: { translations: true } },
                correctOptions: true,
              },
            },
          },
        },
      },
    });
    return { success: true, data };
  }

  @Post('student/bookmarks/:questionId')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async addBookmark(
    @Param('questionId') questionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.prisma.bookmark.upsert({
      where: { userId_questionId: { userId: user.id, questionId } },
      update: {},
      create: { userId: user.id, questionId },
    });
    return { success: true, data };
  }

  @Delete('student/bookmarks/:questionId')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async removeBookmark(
    @Param('questionId') questionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.prisma.bookmark.deleteMany({
      where: { userId: user.id, questionId },
    });
    return { success: true, data: { removed: true } };
  }

  @Get('student/mistakes')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async listMistakes(@CurrentUser() user: AuthUser) {
    const data = await this.prisma.mistakeNotebook.findMany({
      where: { userId: user.id, isMastered: false },
      orderBy: { lastIncorrect: 'desc' },
      take: 50,
      include: {
        question: {
          include: {
            versions: {
              orderBy: { versionNumber: 'desc' },
              take: 1,
              include: {
                translations: true,
                options: { orderBy: { displayOrder: 'asc' }, include: { translations: true } },
                correctOptions: true,
              },
            },
          },
        },
      },
    });
    return { success: true, data };
  }

  @Post('student/mistakes/:id/master')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async markMistakeMastered(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.prisma.mistakeNotebook.updateMany({
      where: { id, userId: user.id },
      data: { isMastered: true, lastCorrect: new Date() },
    });
    return { success: true, data: { mastered: true } };
  }

  @Get('student/history')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async getHistory(@CurrentUser() user: AuthUser) {
    const data = await this.prisma.examAttempt.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: 'desc' },
      take: 30,
      include: {
        exam: { include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } } },
        results: true,
      },
    });
    return { success: true, data };
  }

  @Get('student/study-progress')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async getStudyProgress(@CurrentUser() user: AuthUser) {
    const key = `study_progress:${user.id}`;
    const setting = await this.prisma.systemSetting.findUnique({ where: { key } });
    const state = parseStudyProgress(setting?.valueJson);
    return { success: true, data: state };
  }

  @Post('student/study-progress/toggle')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async toggleStudyProgress(
    @Body() body: { materialId?: string },
    @CurrentUser() user: AuthUser,
  ) {
    const materialId = typeof body?.materialId === 'string' ? body.materialId.trim() : '';
    if (!materialId) {
      throw new BadRequestException('materialId is required');
    }
    const key = `study_progress:${user.id}`;
    const existing = await this.prisma.systemSetting.findUnique({ where: { key } });
    const current = parseStudyProgress(existing?.valueJson);
    const readSet = new Set(current.readMaterialIds);
    let streakDays = current.streakDays;
    let lastReadDate = current.lastReadDate;

    if (readSet.has(materialId)) {
      readSet.delete(materialId);
    } else {
      readSet.add(materialId);
      const today = getTodayUtc();
      const yesterday = getYesterdayUtc();
      if (lastReadDate === today) {
        streakDays = Math.max(1, streakDays);
      } else if (lastReadDate === yesterday) {
        streakDays = streakDays + 1;
      } else {
        streakDays = 1;
      }
      lastReadDate = today;
    }

    const nextState: StudyProgressState = {
      readMaterialIds: Array.from(readSet),
      streakDays,
      lastReadDate,
    };

    await this.prisma.systemSetting.upsert({
      where: { key },
      update: { valueJson: JSON.parse(JSON.stringify(nextState)) },
      create: { key, valueJson: JSON.parse(JSON.stringify(nextState)) },
    });

    return { success: true, data: nextState };
  }

  @Get('student/prefs')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async getPrefs(@CurrentUser() user: AuthUser) {
    const key = `user_prefs:${user.id}`;
    const setting = await this.prisma.systemSetting.findUnique({ where: { key } });
    const prefs = parseUserPrefs(setting?.valueJson);
    return { success: true, data: prefs };
  }

  @Patch('student/prefs')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async updatePrefs(
    @Body()
    body: {
      targetCategoryId?: string | null;
      qualification?: string | null;
      district?: string | null;
    },
    @CurrentUser() user: AuthUser,
  ) {
    const key = `user_prefs:${user.id}`;
    const existing = await this.prisma.systemSetting.findUnique({ where: { key } });
    const current = parseUserPrefs(existing?.valueJson);

    const nextPrefs: UserPrefsState = {
      targetCategoryId:
        body.targetCategoryId !== undefined
          ? body.targetCategoryId?.trim() || null
          : current.targetCategoryId,
      qualification:
        body.qualification !== undefined
          ? body.qualification?.trim() || null
          : current.qualification,
      district:
        body.district !== undefined
          ? body.district?.trim() || null
          : current.district,
    };

    await this.prisma.systemSetting.upsert({
      where: { key },
      update: { valueJson: JSON.parse(JSON.stringify(nextPrefs)) },
      create: { key, valueJson: JSON.parse(JSON.stringify(nextPrefs)) },
    });

    return { success: true, data: nextPrefs };
  }

  @Get('student/recommendations')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard)
  async getRecommendations(@CurrentUser() user: AuthUser) {
    const [attemptsCount, mistakes, prefsSetting, materials] = await Promise.all([
      this.prisma.examAttempt.count({
        where: { userId: user.id, status: 'EVALUATED' },
      }),
      this.prisma.mistakeNotebook.findMany({
        where: { userId: user.id, isMastered: false },
        orderBy: { lastIncorrect: 'desc' },
        take: 100,
        include: {
          question: {
            include: {
              category: { include: { translations: true } },
              subject: true,
            },
          },
        },
      }),
      this.prisma.systemSetting.findUnique({
        where: { key: `user_prefs:${user.id}` },
      }),
      this.prisma.studyMaterial.findMany({
        where: { isPublished: true },
        orderBy: { createdAt: 'desc' },
        include: { folder: true },
        take: 50,
      }),
    ]);

    const prefs = parseUserPrefs(prefsSetting?.valueJson);
    let targetCategoryName: string | null = null;
    if (prefs.targetCategoryId) {
      const cat = await this.prisma.category.findUnique({
        where: { id: prefs.targetCategoryId },
        include: { translations: true },
      });
      targetCategoryName = cat?.translations[0]?.name ?? cat?.slug ?? null;
    }

    const categoryCounts = new Map<string, number>();
    for (const m of mistakes) {
      const catName =
        m.question.category?.translations[0]?.name ??
        m.question.category?.slug ??
        m.question.subject?.name ??
        null;
      if (catName) {
        categoryCounts.set(catName, (categoryCounts.get(catName) ?? 0) + 1);
      }
    }

    const weakCategories = Array.from(categoryCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    const priorityGroupNames = new Set<string>(
      weakCategories.map((w) => w.name.toLowerCase()),
    );
    if (targetCategoryName) {
      priorityGroupNames.add(targetCategoryName.toLowerCase());
    }

    const matchedMaterials = materials.filter((mat) => {
      const groupName = mat.folder?.name?.toLowerCase() ?? '';
      if (!groupName) return false;
      for (const p of priorityGroupNames) {
        if (groupName === p || groupName.includes(p) || p.includes(groupName)) {
          return true;
        }
      }
      return false;
    });

    const chosenMaterials = (matchedMaterials.length > 0 ? matchedMaterials : materials)
      .slice(0, 4)
      .map((mat) => ({
        id: mat.id,
        title: mat.title,
        materialType: mat.materialType,
        group: mat.folder?.name ?? 'General',
      }));

    const hasEnoughData = attemptsCount > 0 || mistakes.length > 0 || Boolean(targetCategoryName);

    return {
      success: true,
      data: {
        hasEnoughData,
        attemptsCount,
        mistakeCount: mistakes.length,
        targetCategoryId: prefs.targetCategoryId,
        targetCategoryName,
        weakCategories,
        recommendedMaterials: chosenMaterials,
        message: hasEnoughData
          ? null
          : 'Complete an exam or pick a target category in Profile to unlock your adaptive study plan.',
      },
    };
  }

  @Get('exams/:examId/leaderboard')
  async getLeaderboard(@Param('examId') examId: string) {
    const results = await this.prisma.result.findMany({
      where: { attempt: { examId, status: 'EVALUATED' } },
      orderBy: [
        { score: 'desc' },
        { accuracy: 'desc' },
        { timeTakenSec: 'asc' },
      ],
      take: 100,
      select: {
        id: true,
        score: true,
        maxScore: true,
        accuracy: true,
        timeTakenSec: true,
        attempt: {
          select: {
            userId: true,
            user: {
              select: {
                publicDisplayName: true,
                fullName: true,
              },
            },
          },
        },
      },
    });

    const seenUsers = new Set<string>();
    const uniqueResults = results.filter((r) => {
      if (seenUsers.has(r.attempt.userId)) return false;
      seenUsers.add(r.attempt.userId);
      return true;
    });

    const data = uniqueResults.slice(0, 50).map((r, idx) => ({
      rank: idx + 1,
      displayName:
        r.attempt.user.publicDisplayName ??
        r.attempt.user.fullName ??
        `Student #${idx + 1}`,
      score: r.score,
      maxScore: r.maxScore,
      accuracy: r.accuracy,
      timeTakenSec: r.timeTakenSec,
    }));

    return { success: true, data };
  }
}
