import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma.service';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AdminMfaGuard } from '../auth/admin-mfa.guard';
import { RequirePermissions } from '../auth/decorators';

@ApiTags('Content & CMS')
@Controller()
export class ContentController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('content/homepage')
  async getHomepage() {
    const now = new Date();
    const [banners, announcements, branding] = await Promise.all([
      this.prisma.banner.findMany({
        where: {
          isVisible: true,
          OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        },
        orderBy: { displayOrder: 'asc' },
      }),
      this.prisma.announcement.findMany({
        where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.systemSetting.findUnique({ where: { key: 'branding' } }),
    ]);

    return {
      success: true,
      data: {
        banners,
        announcements,
        branding: branding?.valueJson ?? null,
      },
    };
  }

  @Get('content/question-of-the-day')
  async getQuestionOfTheDay() {
    const count = await this.prisma.question.count({
      where: { deletedAt: null, publicationStatus: 'PUBLISHED' },
    });
    if (count === 0) {
      return { success: true, data: null };
    }

    const dayIndex = Math.floor(Date.now() / 86_400_000);
    const skip = dayIndex % count;

    const question = await this.prisma.question.findFirst({
      where: { deletedAt: null, publicationStatus: 'PUBLISHED' },
      orderBy: { createdAt: 'asc' },
      skip,
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: {
            translations: true,
            options: {
              orderBy: { displayOrder: 'asc' },
              include: { translations: true },
            },
            correctOptions: true,
          },
        },
      },
    });

    const v = question?.versions[0];
    if (!question || !v) {
      return { success: true, data: null };
    }

    const enTr =
      v.translations.find((t) => t.language === 'en') ?? v.translations[0];

    return {
      success: true,
      data: {
        id: question.id,
        questionText: enTr?.questionText ?? '',
        explanationText: enTr?.explanationText ?? null,
        correctOptionKey: v.correctOptions[0]?.optionKey ?? 'A',
        options: v.options.map((o) => ({
          optionKey: o.optionKey,
          text:
            o.translations.find((t) => t.language === 'en')?.text ??
            o.translations[0]?.text ??
            '',
        })),
      },
    };
  }

  @Get('content/materials')
  async listPublicMaterials() {
    const data = await this.prisma.studyMaterial.findMany({
      where: { isPublished: true, accessType: 'FREE' },
      orderBy: { createdAt: 'desc' },
      include: {
        folder: { select: { id: true, name: true } },
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });
    return { success: true, data };
  }

  @Get('content/materials/:id')
  async getPublicMaterial(@Param('id') id: string) {
    const material = await this.prisma.studyMaterial.findUnique({
      where: { id },
      include: {
        folder: { select: { id: true, name: true } },
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });
    if (!material || !material.isPublished) {
      throw new NotFoundException('Study material not found');
    }

    const siblings = await this.prisma.studyMaterial.findMany({
      where: {
        isPublished: true,
        accessType: 'FREE',
        folderId: material.folderId,
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, title: true, materialType: true },
    });
    const idx = siblings.findIndex((s) => s.id === material.id);
    const prev = idx > 0 ? siblings[idx - 1] : null;
    const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

    // Fetch up to 5 published MCQs for inline practice quiz
    const matchedCat = material.folder?.name
      ? await this.prisma.category.findFirst({
          where: {
            translations: {
              some: { name: { contains: material.folder.name, mode: 'insensitive' } },
            },
          },
          select: { id: true },
        })
      : null;

    const rawQuestions = await this.prisma.question.findMany({
      where: {
        deletedAt: null,
        publicationStatus: 'PUBLISHED',
        ...(matchedCat ? { categoryId: matchedCat.id } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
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
    });

    const practiceQuestions = rawQuestions
      .map((q) => {
        const v = q.versions[0];
        if (!v) return null;
        const tr = v.translations.find((t) => t.language === 'en') ?? v.translations[0];
        return {
          id: q.id,
          questionText: tr?.questionText ?? '',
          explanationText: tr?.explanationText ?? null,
          correctOptionKey: v.correctOptions[0]?.optionKey ?? 'A',
          options: v.options.map((o) => ({
            optionKey: o.optionKey,
            text:
              o.translations.find((t) => t.language === 'en')?.text ??
              o.translations[0]?.text ??
              '',
          })),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      success: true,
      data: {
        material,
        prev,
        next,
        practiceQuestions,
      },
    };
  }

  @Post('admin/content/materials')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('settings:manage')
  async createMaterial(
    @Body()
    body: {
      title: string;
      description?: string;
      materialType?: string;
      externalUrl?: string;
      examGroup?: string;
    },
  ) {
    let folderId: string | null = null;
    const groupName = body.examGroup?.trim();
    if (groupName) {
      const existingFolder = await this.prisma.materialFolder.findFirst({
        where: { name: { equals: groupName, mode: 'insensitive' } },
      });
      if (existingFolder) {
        folderId = existingFolder.id;
      } else {
        const createdFolder = await this.prisma.materialFolder.create({
          data: { name: groupName },
        });
        folderId = createdFolder.id;
      }
    }

    const cleanUrl = body.externalUrl?.trim() || null;

    const data = await this.prisma.studyMaterial.create({
      data: {
        folderId,
        title: body.title.trim(),
        description: body.description?.trim() || null,
        materialType: body.materialType || 'PDF',
        isPublished: true,
        versions: {
          create: {
            versionNumber: 1,
            storageKey: cleanUrl ?? 'note://in-app',
            externalUrl: cleanUrl,
          },
        },
      },
      include: {
        folder: { select: { id: true, name: true } },
        versions: true,
      },
    });
    return { success: true, data };
  }

  @Patch('admin/content/materials/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('settings:manage')
  async updateMaterial(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      description?: string;
      materialType?: string;
      externalUrl?: string;
      examGroup?: string;
    },
  ) {
    const existing = await this.prisma.studyMaterial.findUnique({
      where: { id },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!existing) throw new NotFoundException('Study material not found');

    let folderId: string | null | undefined = undefined;
    if (body.examGroup !== undefined) {
      const groupName = body.examGroup.trim();
      if (!groupName) {
        folderId = null;
      } else {
        const existingFolder = await this.prisma.materialFolder.findFirst({
          where: { name: { equals: groupName, mode: 'insensitive' } },
        });
        folderId = existingFolder
          ? existingFolder.id
          : (await this.prisma.materialFolder.create({ data: { name: groupName } })).id;
      }
    }

    const updated = await this.prisma.studyMaterial.update({
      where: { id },
      data: {
        ...(folderId !== undefined ? { folderId } : {}),
        ...(body.title !== undefined ? { title: body.title.trim() } : {}),
        ...(body.description !== undefined
          ? { description: body.description.trim() || null }
          : {}),
        ...(body.materialType !== undefined ? { materialType: body.materialType } : {}),
      },
      include: {
        folder: { select: { id: true, name: true } },
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });

    if (body.externalUrl !== undefined && existing.versions[0]) {
      const cleanUrl = body.externalUrl.trim() || null;
      await this.prisma.materialVersion.update({
        where: { id: existing.versions[0].id },
        data: {
          storageKey: cleanUrl ?? 'note://in-app',
          externalUrl: cleanUrl,
        },
      });
    }

    return { success: true, data: updated };
  }

  @Delete('admin/content/materials/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('settings:manage')
  async deleteMaterial(@Param('id') id: string) {
    await this.prisma.studyMaterial.delete({ where: { id } });
    return { success: true, data: { deleted: true } };
  }

  @Post('admin/content/banners')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('settings:manage')
  async createBanner(
    @Body() body: { title: string; description?: string; imageUrl: string; linkUrl?: string },
  ) {
    const data = await this.prisma.banner.create({ data: body });
    return { success: true, data };
  }

  @Post('admin/content/announcements')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('settings:manage')
  async createAnnouncement(
    @Body() body: { title: string; body: string; priority?: string; linkUrl?: string },
  ) {
    const data = await this.prisma.announcement.create({ data: body });
    return { success: true, data };
  }

  @Delete('admin/content/announcements/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('settings:manage')
  async deleteAnnouncement(@Param('id') id: string) {
    await this.prisma.announcement.delete({ where: { id } });
    return { success: true, data: { deleted: true } };
  }

  @Put('admin/settings/branding')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('settings:manage')
  async updateBranding(@Body() body: Record<string, unknown>) {
    const data = await this.prisma.systemSetting.upsert({
      where: { key: 'branding' },
      update: { valueJson: body as never },
      create: { key: 'branding', valueJson: body as never },
    });
    return { success: true, data };
  }
}
