import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { AuthUser, CurrentUser } from '../auth/decorators';
import { AttemptsService } from './attempts.service';

@ApiTags('Attempts')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller()
export class AttemptsController {
  constructor(private readonly attemptsService: AttemptsService) {}

  @Post('exams/:examId/start')
  async start(@Param('examId') examId: string, @CurrentUser() user: AuthUser) {
    const data = await this.attemptsService.startAttempt(examId, user.id);
    return { success: true, data };
  }

  @Get('attempts/:attemptId')
  async getState(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.attemptsService.getAttemptState(attemptId, user.id);
    return { success: true, data };
  }

  @Put('attempts/:attemptId/answers')
  async syncAnswer(
    @Param('attemptId') attemptId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.attemptsService.syncAnswer(attemptId, user.id, body);
    return { success: true, data };
  }

  @Post('attempts/:attemptId/submit')
  async submit(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.attemptsService.submitAttempt(attemptId, user.id);
    return { success: true, data };
  }

  @Get('attempts/:attemptId/result')
  async getResult(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.attemptsService.getResult(attemptId, user.id);
    return { success: true, data };
  }

  @Get('attempts/:attemptId/review')
  async getReview(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.attemptsService.getReview(attemptId, user.id);
    return { success: true, data };
  }
}
