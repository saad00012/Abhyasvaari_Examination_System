import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  categoryCreateSchema,
  chapterCreateSchema,
  subjectCreateSchema,
  topicCreateSchema,
} from '@examprep/validation';
import { PrismaService } from '../common/prisma.service';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AdminMfaGuard } from '../auth/admin-mfa.guard';
import { RequirePermissions } from '../auth/decorators';

@ApiTags('Taxonomy')
@Controller()
export class TaxonomyController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('categories')
  async listPublicCategories() {
    const categories = await this.prisma.category.findMany({
      where: { isEnabled: true },
      include: {
        translations: true,
        _count: {
          select: {
            exams: { where: { status: 'PUBLISHED' } },
            questions: { where: { deletedAt: null, publicationStatus: 'PUBLISHED' } },
          },
        },
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return { success: true, data: categories };
  }

  @Get('admin/taxonomy/tree')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async getAdminTree() {
    const [categories, subjects, topics, chapters] = await Promise.all([
      this.prisma.category.findMany({
        include: { translations: true },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.subject.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.topic.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.chapter.findMany({ orderBy: { name: 'asc' } }),
    ]);

    return {
      success: true,
      data: { categories, subjects, topics, chapters },
    };
  }

  @Post('admin/taxonomy/categories')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async createCategory(@Body() body: unknown) {
    const input = categoryCreateSchema.parse(body);
    const category = await this.prisma.category.create({
      data: {
        parentId: input.parentId ?? null,
        slug: input.slug,
        iconUrl: input.iconUrl,
        displayOrder: input.displayOrder,
        isFeatured: input.isFeatured,
        isEnabled: input.isEnabled,
        accessType: input.accessType,
        translations: {
          create: input.translations,
        },
      },
      include: { translations: true },
    });
    return { success: true, data: category };
  }

  @Delete('admin/taxonomy/categories/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async deleteCategory(@Param('id') id: string) {
    await this.prisma.subject.updateMany({
      where: { categoryId: id },
      data: { categoryId: null },
    });
    await this.prisma.category.delete({ where: { id } });
    return { success: true, data: { deleted: true } };
  }

  @Post('admin/taxonomy/subjects')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async createSubject(@Body() body: unknown) {
    const input = subjectCreateSchema.parse(body);
    const subject = await this.prisma.subject.create({
      data: {
        categoryId: input.categoryId ?? null,
        slug: input.slug,
        name: input.name,
      },
    });
    return { success: true, data: subject };
  }

  @Delete('admin/taxonomy/subjects/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async deleteSubject(@Param('id') id: string) {
    await this.prisma.topic.deleteMany({ where: { subjectId: id } });
    await this.prisma.subject.delete({ where: { id } });
    return { success: true, data: { deleted: true } };
  }

  @Post('admin/taxonomy/topics')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async createTopic(@Body() body: unknown) {
    const input = topicCreateSchema.parse(body);
    const topic = await this.prisma.topic.create({ data: input });
    return { success: true, data: topic };
  }

  @Delete('admin/taxonomy/topics/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async deleteTopic(@Param('id') id: string) {
    await this.prisma.topic.delete({ where: { id } });
    return { success: true, data: { deleted: true } };
  }

  @Post('admin/taxonomy/chapters')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('categories:manage')
  async createChapter(@Body() body: unknown) {
    const input = chapterCreateSchema.parse(body);
    const chapter = await this.prisma.chapter.create({ data: input });
    return { success: true, data: chapter };
  }
}
