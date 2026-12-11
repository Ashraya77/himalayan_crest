import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import type { createAuth } from '../config/better-auth.config.js';

@Injectable()
export class TrustedOriginGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService<ReturnType<typeof createAuth>>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    if (
      request.method === 'GET' ||
      request.method === 'HEAD' ||
      request.method === 'OPTIONS'
    ) {
      return true;
    }
    const origin = request.get('Origin') || request.get('Referer');
    const authContext = await this.auth.instance.$context;
    if (!origin || !authContext.isTrustedOrigin(origin)) {
      throw new ForbiddenException('A trusted origin is required.');
    }
    return true;
  }
}
