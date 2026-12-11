import { randomUUID } from 'node:crypto';
import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const log = new Logger('HTTP');

export function requestIdentity(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  response.setHeader('X-Request-Id', randomUUID());
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (
    /^\/api\/v1\/(admin|guide|staff|audit|users|auth)(?:\/|$)/i.test(
      request.path,
    )
  ) {
    response.setHeader('Cache-Control', 'no-store');
  }
  next();
}

@Catch()
export class SafeHttpErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) {
      response.end();
      return;
    }
    if (error instanceof HttpException) {
      const payload = error.getResponse();
      response
        .status(error.getStatus())
        .json(
          typeof payload === 'string'
            ? { statusCode: error.getStatus(), message: payload }
            : payload,
        );
      return;
    }
    // Express body parsers may attach raw request bytes to errors. Only inspect status.
    const status =
      error && typeof error === 'object' && 'status' in error
        ? error.status
        : undefined;
    if (status === 400 || status === 413 || status === 415) {
      response.status(status).json({
        statusCode: status,
        message:
          status === 413 ? 'Request body too large.' : 'Invalid request body.',
      });
      return;
    }
    log.error(
      `Unexpected request failure [${String(response.getHeader('X-Request-Id'))}]`,
    );
    response
      .status(500)
      .json({ statusCode: 500, message: 'Internal server error' });
  }
}
