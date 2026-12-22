import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma.service';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AdminMfaGuard } from '../auth/admin-mfa.guard';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/decorators';

@ApiTags('Reports & Support')
@ApiBearerAuth()
@UseGuards(SupabaseJwtGuard)
@Controller()
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('reports/questions')
  async reportQuestion(
    @Body() body: { questionId: string; reason: string },
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.prisma.questionReport.create({
      data: {
        questionId: body.questionId,
        userId: user.id,
        reason: body.reason,
      },
    });
    return { success: true, data };
  }

  @Post('reports/support')
  async createTicket(
    @Body() body: { subject: string; message: string },
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.prisma.supportTicket.create({
      data: {
        userId: user.id,
        subject: body.subject,
        message: body.message,
      },
    });
    return { success: true, data };
  }

  @Get('admin/reports/questions')
  @UseGuards(PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async listQuestionReports() {
    const data = await this.prisma.questionReport.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { email: true, fullName: true } },
        question: {
          include: {
            versions: {
              orderBy: { versionNumber: 'desc' },
              take: 1,
              include: { translations: true },
            },
          },
        },
      },
    });
    return { success: true, data };
  }

  @Patch('admin/reports/questions/:id')
  @UseGuards(PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async updateReportStatus(
    @Param('id') id: string,
    @Body() body: { status: 'OPEN' | 'RESOLVED' | 'DISMISSED' },
  ) {
    const data = await this.prisma.questionReport.update({
      where: { id },
      data: { status: body.status },
    });
    return { success: true, data };
  }
}
