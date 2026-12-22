import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { AdminMfaGuard } from './admin-mfa.guard';
import { SupabaseJwtGuard } from './supabase-jwt.guard';

function mockContext(req: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('Auth & RBAC Guards', () => {
  it('SupabaseJwtGuard rejects missing Authorization header', async () => {
    const guard = new SupabaseJwtGuard({} as never, {} as never);
    await assert.rejects(
      () => guard.canActivate(mockContext({ headers: {} })),
      UnauthorizedException,
    );
  });

  it('PermissionsGuard blocks user without required permission', () => {
    const reflector = {
      getAllAndOverride: () => ['admin:access'],
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    assert.throws(
      () =>
        guard.canActivate(
          mockContext({ user: { id: 'u1', aal: 'aal1', roles: ['STUDENT'], permissions: [] } }),
        ),
      ForbiddenException,
    );
  });

  it('PermissionsGuard allows user with required permission', () => {
    const reflector = {
      getAllAndOverride: () => ['admin:access'],
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector);

    assert.equal(
      guard.canActivate(
        mockContext({
          user: { id: 'u1', aal: 'aal2', roles: ['ADMIN'], permissions: ['admin:access'] },
        }),
      ),
      true,
    );
  });

  it('AdminMfaGuard allows aal1 by default and enforces aal2 when REQUIRE_ADMIN_MFA=true', () => {
    const guard = new AdminMfaGuard();
    const prev = process.env.REQUIRE_ADMIN_MFA;

    process.env.REQUIRE_ADMIN_MFA = 'false';
    assert.equal(
      guard.canActivate(mockContext({ user: { id: 'u1', aal: 'aal1' } })),
      true,
    );

    process.env.REQUIRE_ADMIN_MFA = 'true';
    assert.throws(
      () => guard.canActivate(mockContext({ user: { id: 'u1', aal: 'aal1' } })),
      ForbiddenException,
    );
    assert.equal(
      guard.canActivate(mockContext({ user: { id: 'u1', aal: 'aal2' } })),
      true,
    );

    process.env.REQUIRE_ADMIN_MFA = prev;
  });
});
