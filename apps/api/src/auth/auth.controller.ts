import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { SignJWT } from 'jose';
import { PrismaService } from '../common/prisma.service';

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

export function getLocalJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ??
    process.env.SUPABASE_JWT_SECRET ??
    'examprep-dev-jwt-secret-change-me';
  return new TextEncoder().encode(secret);
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  private async signToken(userId: string, email: string) {
    return new SignJWT({ email, aal: 'aal1' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime('8h')
      .sign(getLocalJwtSecret());
  }

  @Post('register')
  async register(
    @Body() body: { email?: string; password?: string; fullName?: string },
  ) {
    const email = body.email?.trim().toLowerCase();
    const password = body.password;
    const fullName = body.fullName?.trim();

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

    const userRole = await this.prisma.role.findUnique({
      where: { name: 'USER' },
    });

    const user = await this.prisma.userProfile.create({
      data: {
        email,
        fullName: fullName || null,
        passwordHash: hashPassword(password),
        userRoles: userRole ? { create: { roleId: userRole.id } } : undefined,
      } as never,
      include: { userRoles: { include: { role: true } } },
    });

    const roles = user.userRoles.map((ur) => ur.role.name);
    const token = await this.signToken(user.id, email);

    return {
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          roles,
        },
      },
    };
  }

  @Post('login')
  async login(@Body() body: { email?: string; password?: string }) {
    const email = body.email?.trim().toLowerCase();
    const password = body.password;

    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }

    const user = (await this.prisma.userProfile.findUnique({
      where: { email },
      include: { userRoles: { include: { role: true } } },
    })) as
      | (Awaited<ReturnType<typeof this.prisma.userProfile.findUnique>> & {
          passwordHash?: string | null;
          userRoles: Array<{ role: { name: string } }>;
        })
      | null;

    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Account is disabled. Please contact an administrator.');
    }

    const roles = user.userRoles.map((ur) => ur.role.name);
    const token = await this.signToken(user.id, email);

    return {
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          roles,
        },
      },
    };
  }
}
