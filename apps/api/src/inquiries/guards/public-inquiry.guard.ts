import {
  HttpException,
  HttpStatus,
  Injectable,
  UnsupportedMediaTypeException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';

const windowMs = 10 * 60 * 1000;
const maxRequests = 5;
const maxClients = 10000;

@Injectable()
export class PublicInquiryGuard implements CanActivate {
  private readonly clients = new Map<
    string,
    { expiresAt: number; count: number }
  >();
  private nextSweep = 0;

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    if (!request.is('application/json')) {
      throw new UnsupportedMediaTypeException('Send the inquiry as JSON.');
    }

    const now = Date.now();
    if (now >= this.nextSweep) {
      for (const [address, bucket] of this.clients) {
        if (bucket.expiresAt <= now) this.clients.delete(address);
      }
      this.nextSweep = now + 60000;
    }

    // Use the address resolved at the configured proxy boundary.
    const address = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const existing = this.clients.get(address);
    if (existing && existing.expiresAt > now) {
      if (existing.count >= maxRequests)
        this.reject(http.getResponse<Response>(), existing.expiresAt - now);
      existing.count += 1;
    } else {
      if (!existing && this.clients.size >= maxClients) {
        this.reject(http.getResponse<Response>(), this.nextSweep - now);
      }
      this.clients.set(address, { expiresAt: now + windowMs, count: 1 });
    }
    return true;
  }

  private reject(response: Response, timeLeft: number): never {
    response.setHeader('Retry-After', Math.max(1, Math.ceil(timeLeft / 1000)));
    throw new HttpException(
      'Too many inquiry submissions. Try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
