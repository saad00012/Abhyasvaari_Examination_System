import { Module } from '@nestjs/common';
import { PrismaService } from './common/prisma.service';
import { RedisService } from './common/redis.service';
import { HealthController } from './health/health.controller';
import { UsersController } from './users/users.controller';
import { TaxonomyController } from './taxonomy/taxonomy.controller';
import { QuestionsController } from './questions/questions.controller';
import { QuestionsService } from './questions/questions.service';
import { ImportsController } from './imports/imports.controller';
import { ImportsService } from './imports/imports.service';
import { ExamsController } from './exams/exams.controller';
import { ExamsService } from './exams/exams.service';
import { AttemptsController } from './attempts/attempts.controller';
import { AttemptsService } from './attempts/attempts.service';
import { StudentController } from './student/student.controller';
import { ContentController } from './content/content.controller';
import { NotificationsController } from './notifications/notifications.controller';
import { ReportsController } from './reports/reports.controller';
import { AuthController } from './auth/auth.controller';

@Module({
  controllers: [
    AuthController,
    HealthController,
    UsersController,
    TaxonomyController,
    QuestionsController,
    ImportsController,
    ExamsController,
    AttemptsController,
    StudentController,
    ContentController,
    NotificationsController,
    ReportsController,
  ],
  providers: [
    PrismaService,
    RedisService,
    QuestionsService,
    ImportsService,
    ExamsService,
    AttemptsService,
  ],
})
export class AppModule {}
