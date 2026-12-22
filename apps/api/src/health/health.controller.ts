import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  async check() {
    let db = 'down';
    let cache = 'down';

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      db = 'up';
    } catch {
      db = 'down';
    }

    try {
      const pong = await this.redis.client.ping();
      if (pong === 'PONG') cache = 'up';
    } catch {
      cache = 'down';
    }

    return {
      status: db === 'up' && cache === 'up' ? 'ok' : 'degraded',
      services: { db, cache },
      timestamp: new Date().toISOString(),
    };
  }
}
