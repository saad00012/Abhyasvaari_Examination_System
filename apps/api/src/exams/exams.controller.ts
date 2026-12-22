import {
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
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AdminMfaGuard } from '../auth/admin-mfa.guard';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/decorators';
import { ExamsService } from './exams.service';

@ApiTags('Exams')
@Controller()
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @Get('exams')
  async listPublished() {
    const data = await this.examsService.listPublished();
    return { success: true, data };
  }

  @Get('exams/:id/instructions')
  async getPublicInstructions(@Param('id') id: string) {
    const data = await this.examsService.getPublicInstructions(id);
    return { success: true, data };
  }

  @Get('admin/exams')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async listAdmin() {
    const data = await this.examsService.listAdmin();
    return { success: true, data };
  }

  @Post('admin/exams')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async create(@Body() body: unknown) {
    const data = await this.examsService.create(body);
    return { success: true, data };
  }

  @Post('admin/exams/auto-select')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async autoSelect(@Body() body: unknown) {
    const data = await this.examsService.selectQuestionsByRule(body);
    return { success: true, data };
  }

  @Post('admin/exams/:id/publish')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:publish')
  async publish(@Param('id') id: string) {
    const data = await this.examsService.publish(id);
    return { success: true, data };
  }

  @Post('admin/exams/:id/unpublish')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:publish')
  async unpublish(@Param('id') id: string) {
    const data = await this.examsService.unpublish(id);
    return { success: true, data };
  }

  @Delete('admin/exams/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async removeExam(@Param('id') id: string) {
    const data = await this.examsService.deleteExam(id);
    return { success: true, data };
  }

  @Get('admin/exams/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async getExam(@Param('id') id: string) {
    const data = await this.examsService.getExamWithQuestions(id);
    return { success: true, data };
  }

  @Patch('admin/exams/:id')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async updateExam(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      description?: string | null;
      categoryId?: string | null;
      mode?: string;
      durationSeconds?: number;
      passingMarks?: number | null;
    },
  ) {
    const data = await this.examsService.updateExamMeta(id, body);
    return { success: true, data };
  }

  @Post('admin/exams/:id/sections')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async createSection(
    @Param('id') id: string,
    @Body()
    body: {
      title: string;
      durationMinutes?: number;
      positiveMarks?: number;
      negativeMarks?: number;
    },
  ) {
    const data = await this.examsService.createSection(id, body);
    return { success: true, data };
  }

  @Delete('admin/exams/:id/sections/:sectionId')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async deleteSection(
    @Param('id') id: string,
    @Param('sectionId') sectionId: string,
  ) {
    const data = await this.examsService.deleteSection(id, sectionId);
    return { success: true, data };
  }

  @Post('admin/exams/:id/questions')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async addQuestions(
    @Param('id') id: string,
    @Body() body: { questionVersionIds: string[]; sectionId?: string | null },
  ) {
    const data = await this.examsService.addQuestionsToExam(
      id,
      body.questionVersionIds ?? [],
      body.sectionId ?? null,
    );
    return { success: true, data };
  }

  @Delete('admin/exams/:id/questions/:qvId')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async removeQuestion(
    @Param('id') id: string,
    @Param('qvId') qvId: string,
  ) {
    const data = await this.examsService.removeQuestionFromExam(id, qvId);
    return { success: true, data };
  }

  @Post('admin/exams/:id/import-questions')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('exams:manage')
  async importQuestions(
    @Param('id') id: string,
    @Body()
    body: {
      sectionId?: string | null;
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
      }>;
    },
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.examsService.importQuestionsToExam(
      id,
      user.id,
      body.items ?? [],
      body.sectionId ?? null,
    );
    return { success: true, data };
  }
}
