import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthUser } from './decorators';

@Injectable()
export class AdminMfaGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = req.user;

    if (!user) {
      throw new ForbiddenException('Missing authenticated user');
    }

    // Enforce AAL2 only when explicitly enabled via REQUIRE_ADMIN_MFA=true
    if (process.env.REQUIRE_ADMIN_MFA === 'true' && user.aal !== 'aal2') {
      throw new ForbiddenException(
        'Admin access requires TOTP MFA verification (aal2)',
      );
    }

    return true;
  }
}
