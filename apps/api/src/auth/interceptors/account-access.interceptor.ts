import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaClient } from '../../generated/prisma/client.js';
import type { createAuth } from '../config/better-auth.config.js';
import { AUTH_DATABASE } from '../providers/auth-database.provider.js';
import { readSessionState } from '../utils/session-policy.js';

type AuthenticatedRequest = {
  session?: ReturnType<typeof createAuth>['$Infer']['Session'] | null;
};

@Injectable()
export class AccountAccessInterceptor implements NestInterceptor {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly reflector: Reflector,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    // Use the same metadata as Better Auth's AllowAnonymous decorator.
    const isPublic = this.reflector.getAllAndOverride<boolean>('PUBLIC', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (request.session && !isPublic) {
      const state = await readSessionState(this.db, request.session.session);
      if (!state) throw new UnauthorizedException();
      if (!state.ready)
        throw new ForbiddenException(
          'Complete account setup and sign in again.',
        );
    }
    return next.handle();
  }
}
