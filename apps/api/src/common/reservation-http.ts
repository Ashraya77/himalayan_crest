import {
  applyDecorators,
  Injectable,
  UseGuards,
  UseInterceptors,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { ApiCookieAuth, ApiQuery } from '@nestjs/swagger';
import { Roles } from '@thallesp/nestjs-better-auth';
import type { Response } from 'express';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';

@Injectable()
class PrivateReservationResponse implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    context
      .switchToHttp()
      .getResponse<Response>()
      .setHeader('Cache-Control', 'no-store');
    return next.handle();
  }
}

export function AdminReservationRoutes() {
  return applyDecorators(
    Roles(['admin']),
    UseGuards(TrustedOriginGuard),
    UseInterceptors(PrivateReservationResponse),
    ApiCookieAuth('session'),
  );
}

export function ApiReservationPage(search = true) {
  const decorators = [
    ApiQuery({ name: 'offset', required: false, type: Number }),
    ApiQuery({ name: 'limit', required: false, type: Number }),
  ];
  if (search)
    decorators.push(
      ApiQuery({ name: 'search', required: false, type: String }),
    );
  return applyDecorators(...decorators);
}
