import { Module, type DynamicModule } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule as BetterAuthModule } from '@thallesp/nestjs-better-auth';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { createAuth } from './config/better-auth.config.js';
import { clientIpHeader } from './constants/auth.constants.js';
import { TrustedOriginGuard } from './guards/trusted-origin.guard.js';
import { AccountAccessInterceptor } from './interceptors/account-access.interceptor.js';
import {
  AUTH_DATABASE,
  AuthLifecycle,
} from './providers/auth-database.provider.js';

@Module({})
export class AuthModule {
  static register(
    auth: ReturnType<typeof createAuth>,
    db: PrismaClient,
  ): DynamicModule {
    return {
      module: AuthModule,
      global: true,
      exports: [AUTH_DATABASE, TrustedOriginGuard],
      imports: [
        BetterAuthModule.forRoot({
          auth,
          disableTrustedOriginsCors: true,
          middleware: (request, response, next) => {
            // Replace inbound values with the address resolved from the configured proxy boundary.
            const req = request as import('express').Request;
            const res = response as import('express').Response;
            req.headers[clientIpHeader] = req.ip ?? req.socket.remoteAddress;
            res.setHeader('Cache-Control', 'no-store');
            next();
          },
        }),
      ],
      providers: [
        { provide: AUTH_DATABASE, useValue: db },
        AuthLifecycle,
        TrustedOriginGuard,
        { provide: APP_INTERCEPTOR, useClass: AccountAccessInterceptor },
      ],
    };
  }
}
