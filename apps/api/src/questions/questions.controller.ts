import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { paginationQuerySchema } from '@examprep/validation';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AdminMfaGuard } from '../auth/admin-mfa.guard';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/decorators';
import { QuestionsService } from './questions.service';

@ApiTags('Admin Questions')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
@Controller('admin/questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Get()
  @RequirePermissions('questions:create')
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('categoryId') categoryId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('topicId') topicId?: string,
    @Query('status') status?: string,
  ) {
    const pq = paginationQuerySchema.parse({ page, limit, search });
    const data = await this.questionsService.list({
      ...pq,
      categoryId,
      subjectId,
      topicId,
      status,
    });
    return { success: true, data };
  }

  @Post('bulk-import')
  @RequirePermissions('questions:create')
  async bulkImport(
    @Body()
    body: {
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
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.questionsService.bulkImportToTopic(user.id, {
      ...body,
      items: body.items ?? [],
    });
    return { success: true, data };
  }

  @Post()
  @RequirePermissions('questions:create')
  async create(@Body() body: unknown, @CurrentUser() user: AuthUser) {
    const data = await this.questionsService.create(body, user.id);
    return { success: true, data };
  }

  @Put(':id')
  @RequirePermissions('questions:create')
  async update(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.questionsService.createNewVersion(id, body, user.id);
    return { success: true, data };
  }

  @Post(':id/submit-review')
  @RequirePermissions('questions:create')
  async submitReview(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const data = await this.questionsService.transitionReview(id, 'IN_REVIEW', user.id);
    return { success: true, data };
  }

  @Post(':id/approve')
  @RequirePermissions('questions:review')
  async approve(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const data = await this.questionsService.transitionReview(id, 'APPROVED', user.id);
    return { success: true, data };
  }

  @Post(':id/reject')
  @RequirePermissions('questions:review')
  async reject(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const data = await this.questionsService.transitionReview(id, 'REJECTED', user.id);
    return { success: true, data };
  }

  @Post(':id/publish')
  @RequirePermissions('questions:publish')
  async publish(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const data = await this.questionsService.transitionReview(id, 'PUBLISHED', user.id);
    return { success: true, data };
  }

  @Delete(':id')
  @RequirePermissions('questions:create')
  async remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const data = await this.questionsService.softDelete(id, user.id);
    return { success: true, data };
  }
}
