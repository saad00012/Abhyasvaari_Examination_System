import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { SupabaseJwtGuard } from '../auth/supabase-jwt.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AdminMfaGuard } from '../auth/admin-mfa.guard';
import { AuthUser, CurrentUser, RequirePermissions } from '../auth/decorators';
import { hashPassword, verifyPassword } from '../auth/auth.controller';

@ApiTags('Users')
@ApiBearerAuth()
@Controller()
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get('me')
  @UseGuards(SupabaseJwtGuard)
  async getMe(@CurrentUser() user: AuthUser) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { id: user.id },
      select: { fullName: true, preferredLanguage: true },
    });
    return {
      success: true,
      data: {
        id: user.id,
        email: user.email ?? null,
        fullName: profile?.fullName ?? null,
        preferredLanguage: profile?.preferredLanguage ?? 'en',
        aal: user.aal,
        roles: user.roles,
        permissions: user.permissions,
      },
    };
  }

  @Patch('me')
  @UseGuards(SupabaseJwtGuard)
  async updateMe(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      fullName?: string;
      preferredLanguage?: string;
      currentPassword?: string;
      newPassword?: string;
    },
  ) {
    const existing = await this.prisma.userProfile.findUnique({
      where: { id: user.id },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Profile not found');
    }

    const updateData: {
      fullName?: string | null;
      preferredLanguage?: string;
      passwordHash?: string;
    } = {};

    if (body.fullName !== undefined) {
      updateData.fullName = body.fullName.trim() || null;
    }
    if (
      body.preferredLanguage === 'en' ||
      body.preferredLanguage === 'mr' ||
      body.preferredLanguage === 'hi'
    ) {
      updateData.preferredLanguage = body.preferredLanguage;
    }
    if (body.newPassword) {
      if (body.newPassword.length < 6) {
        throw new BadRequestException('New password must be at least 6 characters');
      }
      if (
        !body.currentPassword ||
        !existing.passwordHash ||
        !verifyPassword(body.currentPassword, existing.passwordHash)
      ) {
        throw new BadRequestException('Current password is incorrect');
      }
      updateData.passwordHash = hashPassword(body.newPassword);
    }

    const updated = await this.prisma.userProfile.update({
      where: { id: user.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        fullName: true,
        preferredLanguage: true,
      },
    });

    return {
      success: true,
      data: {
        ...updated,
        aal: user.aal,
        roles: user.roles,
        permissions: user.permissions,
      },
    };
  }

  @Get('admin/ping')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  adminPing(@CurrentUser() user: AuthUser) {
    return {
      success: true,
      data: {
        message: 'Admin access verified with RBAC and AAL2 MFA',
        actorId: user.id,
      },
    };
  }

  @Get('admin/dashboard')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async adminDashboard() {
    const [totalStudents, questionBank, activeExams, testsAttempted] =
      await Promise.all([
        this.prisma.userProfile.count({ where: { deletedAt: null } }),
        this.prisma.question.count({ where: { deletedAt: null } }),
        this.prisma.exam.count({ where: { status: 'PUBLISHED' } }),
        this.prisma.examAttempt.count(),
      ]);

    return {
      success: true,
      data: {
        totalStudents,
        questionBank,
        activeExams,
        testsAttempted,
      },
    };
  }

  @Get('admin/students')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('students:view')
  async listStudents(
    @Query('search') search?: string,
    @Query('role') role?: string,
  ) {
    const q = search?.trim();
    const roleFilter = role?.trim().toUpperCase();

    const students = await this.prisma.userProfile.findMany({
      where: {
        deletedAt: null,
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: 'insensitive' } },
                { fullName: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(roleFilter && roleFilter !== 'ALL'
          ? { userRoles: { some: { role: { name: roleFilter } } } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        email: true,
        fullName: true,
        preferredLanguage: true,
        isActive: true,
        createdAt: true,
        userRoles: { include: { role: { select: { name: true } } } },
        _count: { select: { examAttempts: true } },
      },
    });
    return { success: true, data: students };
  }

  @Post('admin/students')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async createStudent(
    @CurrentUser() actor: AuthUser,
    @Body()
    body: {
      email?: string;
      fullName?: string;
      password?: string;
      roleName?: 'ADMIN' | 'USER';
      preferredLanguage?: string;
      isActive?: boolean;
    },
  ) {
    const email = body.email?.trim().toLowerCase();
    const password = body.password;
    const roleName = body.roleName === 'ADMIN' ? 'ADMIN' : 'USER';

    if (!email || !password || password.length < 6) {
      throw new BadRequestException(
        'Valid email and password (min 6 chars) are required',
      );
    }

    const existing = await this.prisma.userProfile.findUnique({
      where: { email },
    });
    if (existing) {
      throw new BadRequestException('An account with this email already exists');
    }

    const role = await this.prisma.role.findUnique({
      where: { name: roleName },
    });
    if (!role) {
      throw new BadRequestException(`Role ${roleName} not found`);
    }

    const created = await this.prisma.userProfile.create({
      data: {
        email,
        fullName: body.fullName?.trim() || null,
        preferredLanguage: body.preferredLanguage || 'en',
        isActive: body.isActive ?? true,
        passwordHash: hashPassword(password),
        userRoles: { create: { roleId: role.id } },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        preferredLanguage: true,
        isActive: true,
        createdAt: true,
        userRoles: { include: { role: { select: { name: true } } } },
        _count: { select: { examAttempts: true } },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'USER_CREATED',
        resourceType: 'user_profiles',
        resourceId: created.id,
        afterJson: { email: created.email, roleName, isActive: created.isActive },
      },
    });

    return { success: true, data: created };
  }

  @Patch('admin/students/:id')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async updateStudent(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body()
    body: {
      email?: string;
      fullName?: string;
      preferredLanguage?: string;
      isActive?: boolean;
      roleName?: 'ADMIN' | 'USER';
      newPassword?: string;
    },
  ) {
    const existing = await this.prisma.userProfile.findUnique({
      where: { id },
      include: { userRoles: { include: { role: true } } },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('User not found');
    }

    if (actor.id === id) {
      if (body.isActive === false) {
        throw new BadRequestException('You cannot disable your own account');
      }
      if (body.roleName && body.roleName !== 'ADMIN') {
        throw new BadRequestException('You cannot remove your own ADMIN role');
      }
    }

    const nextEmail = body.email !== undefined ? body.email.trim().toLowerCase() : undefined;
    if (nextEmail !== undefined) {
      if (!nextEmail) {
        throw new BadRequestException('Email cannot be empty');
      }
      if (nextEmail !== existing.email) {
        const conflict = await this.prisma.userProfile.findUnique({
          where: { email: nextEmail },
        });
        if (conflict && conflict.id !== id) {
          throw new BadRequestException('Email is already in use by another user');
        }
      }
    }

    if (body.newPassword !== undefined && body.newPassword.length > 0 && body.newPassword.length < 6) {
      throw new BadRequestException('New password must be at least 6 characters');
    }

    const updateData: {
      email?: string;
      fullName?: string | null;
      preferredLanguage?: string;
      isActive?: boolean;
      passwordHash?: string;
    } = {};

    if (nextEmail !== undefined) updateData.email = nextEmail;
    if (body.fullName !== undefined) updateData.fullName = body.fullName.trim() || null;
    if (body.preferredLanguage !== undefined) updateData.preferredLanguage = body.preferredLanguage;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;
    if (body.newPassword && body.newPassword.length >= 6) {
      updateData.passwordHash = hashPassword(body.newPassword);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userProfile.update({
        where: { id },
        data: updateData,
      });

      if (body.roleName) {
        const role = await tx.role.findUnique({ where: { name: body.roleName } });
        if (!role) {
          throw new BadRequestException(`Role ${body.roleName} not found`);
        }
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.create({ data: { userId: id, roleId: role.id } });
      }
    });

    try {
      await this.redis.client.del(`rbac:user:${id}`);
    } catch {
      // Ignore Redis unavailability
    }

    const updated = await this.prisma.userProfile.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        preferredLanguage: true,
        isActive: true,
        createdAt: true,
        userRoles: { include: { role: { select: { name: true } } } },
        _count: { select: { examAttempts: true } },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'USER_UPDATED',
        resourceType: 'user_profiles',
        resourceId: id,
        beforeJson: {
          email: existing.email,
          fullName: existing.fullName,
          isActive: existing.isActive,
          roles: existing.userRoles.map((ur) => ur.role.name),
        },
        afterJson: {
          email: updated?.email,
          fullName: updated?.fullName,
          isActive: updated?.isActive,
          roles: updated?.userRoles.map((ur) => ur.role.name),
          passwordReset: Boolean(body.newPassword),
        },
      },
    });

    return { success: true, data: updated };
  }

  @Delete('admin/students/:id')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async deleteStudent(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
  ) {
    if (actor.id === id) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const existing = await this.prisma.userProfile.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.userProfile.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    try {
      await this.redis.client.del(`rbac:user:${id}`);
    } catch {
      // Ignore Redis unavailability
    }

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'USER_DELETED',
        resourceType: 'user_profiles',
        resourceId: id,
        beforeJson: { email: existing.email, fullName: existing.fullName },
      },
    });

    return { success: true, data: { deleted: true } };
  }

  @Get('admin/audit-logs')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('audit:view')
  async listAuditLogs() {
    const logs = await this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { success: true, data: logs };
  }

  @Get('admin/live-exams')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async getLiveExams() {
    const now = new Date();
    const [activeAttempts, publishedExamsCount] = await Promise.all([
      this.prisma.examAttempt.findMany({
        where: {
          status: 'IN_PROGRESS',
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: { startedAt: 'desc' },
        take: 100,
        include: {
          user: { select: { id: true, email: true, fullName: true } },
          exam: {
            include: {
              versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
            },
          },
        },
      }),
      this.prisma.exam.count({ where: { status: 'PUBLISHED' } }),
    ]);

    return {
      success: true,
      data: {
        liveCount: activeAttempts.length,
        publishedExamsCount,
        activeAttempts,
      },
    };
  }

  @Get('admin/exam-history')
  @UseGuards(SupabaseJwtGuard, PermissionsGuard, AdminMfaGuard)
  @RequirePermissions('admin:access')
  async getExamHistory() {
    const [exams, totalConducted] = await Promise.all([
      this.prisma.exam.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
          attempts: {
            where: { status: { in: ['EVALUATED', 'SUBMITTED', 'EXPIRED'] } },
            orderBy: { submittedAt: 'desc' },
            include: {
              user: { select: { id: true, email: true, fullName: true } },
              results: true,
            },
          },
        },
      }),
      this.prisma.examAttempt.count({
        where: { status: { in: ['EVALUATED', 'SUBMITTED', 'EXPIRED'] } },
      }),
    ]);

    const examSummaries = exams
      .filter((ex) => ex.attempts.length > 0)
      .map((ex) => {
        const evaluatedResults = ex.attempts.flatMap((a) => a.results);
        const avgAccuracy =
          evaluatedResults.length > 0
            ? Number(
                (
                  evaluatedResults.reduce((s, r) => s + Number(r.accuracy), 0) /
                  evaluatedResults.length
                ).toFixed(1),
              )
            : 0;
        const avgScore =
          evaluatedResults.length > 0
            ? Number(
                (
                  evaluatedResults.reduce((s, r) => s + Number(r.score), 0) /
                  evaluatedResults.length
                ).toFixed(1),
              )
            : 0;

        return {
          examId: ex.id,
          title: ex.versions[0]?.title ?? ex.slug,
          mode: ex.mode,
          durationSeconds: ex.durationSeconds,
          totalQuestions: ex.totalQuestions,
          maxMarks: ex.maxMarks,
          attemptCount: ex.attempts.length,
          avgScore,
          avgAccuracy,
          attempts: ex.attempts.map((a) => ({
            id: a.id,
            status: a.status,
            submittedAt: a.submittedAt,
            studentEmail: a.user.email ?? a.user.fullName ?? 'Student',
            studentName: a.user.fullName,
            score: a.results[0]?.score ?? null,
            maxScore: a.results[0]?.maxScore ?? ex.maxMarks,
            accuracy: a.results[0]?.accuracy ?? null,
            correctCount: a.results[0]?.correctCount ?? null,
            incorrectCount: a.results[0]?.incorrectCount ?? null,
            unansweredCount: a.results[0]?.unansweredCount ?? null,
          })),
        };
      });

    return {
      success: true,
      data: {
        totalConducted,
        totalExamsConducted: examSummaries.length,
        exams: examSummaries,
      },
    };
  }
}
