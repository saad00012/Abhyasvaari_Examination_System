import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AdminMfaGuard } from '../auth/admin-mfa.guard';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/decorators';
import { ImportsService } from './imports.service';

@ApiTags('Admin Imports')
@Controller('admin/imports')
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Get('template')
  async downloadTemplate(
    @Query('type') type: string | undefined,
    @Res() res: Response,
  ) {
    const questionsOnly = type === 'questions';
    const buffer = await this.importsService.generateTemplateBuffer(questionsOnly);
    const filename = questionsOnly
      ? 'examprep-question-bank-template.xlsx'
      : 'examprep-questions-template.xlsx';
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.send(buffer);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async listBatches() {
    const data = await this.importsService.listBatches();
    return { success: true, data };
  }

  @Get('presets')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async listPresets() {
    const data = await this.importsService.listPresets();
    return { success: true, data };
  }

  @Post('presets')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async savePreset(
    @Body() body: { name: string; mappingJson: Record<string, string> },
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.importsService.savePreset(
      body.name,
      body.mappingJson,
      user.id,
    );
    return { success: true, data };
  }

  @Post('batches')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async createBatch(
    @Body() body: { fileName: string; rows: Record<string, unknown>[] },
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.importsService.createBatchFromRows(
      body.fileName,
      user.id,
      body.rows ?? [],
    );
    return { success: true, data };
  }

  @Get(':batchId')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async getBatch(@Param('batchId') batchId: string) {
    const data = await this.importsService.getBatch(batchId);
    return { success: true, data };
  }

  @Post(':batchId/confirm')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async confirmBatch(@Param('batchId') batchId: string, @Body() body: unknown) {
    const data = await this.importsService.confirmBatch(batchId, body);
    return { success: true, data };
  }

  @Post(':batchId/rollback')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async rollbackBatch(@Param('batchId') batchId: string) {
    const data = await this.importsService.rollbackBatch(batchId);
    return { success: true, data };
  }

  @Get(':batchId/errors/export')
  @ApiBearerAuth()
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('imports:manage')
  async exportErrors(@Param('batchId') batchId: string, @Res() res: Response) {
    const csv = await this.importsService.exportErrorsCsv(batchId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="import-errors-${batchId}.csv"`,
    );
    res.send(csv);
  }
}
