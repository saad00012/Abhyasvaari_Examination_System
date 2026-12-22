import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { AuthUser } from './decorators';
import { getLocalJwtSecret } from './auth.controller';

@Injectable()
export class SupabaseJwtGuard implements CanActivate {
  private jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      user?: AuthUser;
    }>();

    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Empty bearer token');
    }

    const payload = await this.verifyToken(token);
    const userId = payload.sub;
    if (!userId) {
      throw new UnauthorizedException('Token missing subject (sub)');
    }

    const aal = typeof payload.aal === 'string' ? payload.aal : 'aal1';
    const email = typeof payload.email === 'string' ? payload.email : undefined;

    const { roles, permissions } = await this.loadOrProvisionUser(userId, email);

    req.user = { id: userId, email, aal, roles, permissions };
    return true;
  }

  private async verifyToken(token: string) {
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;
    const supabaseUrl = process.env.SUPABASE_URL;

    try {
      const header = decodeProtectedHeader(token);

      if (header.alg === 'HS256') {
        const { payload } = await jwtVerify(token, getLocalJwtSecret());
        return payload;
      }

      if (supabaseUrl) {
        if (!this.jwks) {
          this.jwks = createRemoteJWKSet(
            new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`),
          );
        }
        const { payload } = await jwtVerify(token, this.jwks);
        return payload;
      }

      if (jwtSecret) {
        const secretKey = new TextEncoder().encode(jwtSecret);
        const { payload } = await jwtVerify(token, secretKey);
        return payload;
      }

      throw new UnauthorizedException('JWT verification is not configured');
    } catch (err) {
      console.error('[SupabaseJwtGuard] Token verification failed:', err);
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private async loadOrProvisionUser(
    userId: string,
    email?: string,
  ): Promise<{ roles: string[]; permissions: string[] }> {
    const cacheKey = `rbac:user:${userId}`;
    try {
      const cached = await this.redis.client.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as {
          roles: string[];
          permissions: string[];
          isActive?: boolean;
        };
        if (parsed.isActive === false) {
          throw new UnauthorizedException('Account is disabled');
        }
        return { roles: parsed.roles, permissions: parsed.permissions };
      }
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      // Fall through to DB if Redis is unavailable
    }

    let profile = await this.prisma.userProfile.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!profile) {
      const userRole = await this.prisma.role.findUnique({
        where: { name: 'USER' },
      });

      profile = await this.prisma.userProfile.create({
        data: {
          id: userId,
          email: email ?? null,
          userRoles: userRole
            ? { create: { roleId: userRole.id } }
            : undefined,
        },
        include: {
          userRoles: {
            include: {
              role: {
                include: {
                  rolePermissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      });
    }

    if (!profile.isActive || profile.deletedAt) {
      throw new UnauthorizedException('Account is disabled');
    }

    const roles = profile.userRoles.map((ur) => ur.role.name);
    const permSet = new Set<string>();
    for (const ur of profile.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permSet.add(rp.permission.code);
      }
    }

    const result = { roles, permissions: Array.from(permSet), isActive: profile.isActive };

    try {
      await this.redis.client.set(cacheKey, JSON.stringify(result), 'EX', 60);
    } catch {
      // Ignore cache write errors
    }

    return { roles: result.roles, permissions: result.permissions };
  }
}
