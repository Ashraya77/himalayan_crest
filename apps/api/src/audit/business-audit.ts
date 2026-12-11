import { AsyncLocalStorage } from 'node:async_hooks';
import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import type { createAuth } from '../auth/config/better-auth.config.js';
import type { Prisma } from '../generated/prisma/client.js';

const actorContext = new AsyncLocalStorage<string>();
type AuthRequest = {
  session?: ReturnType<typeof createAuth>['$Infer']['Session'] | null;
};

@Injectable()
export class BusinessAuditContext implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const actor = context.switchToHttp().getRequest<AuthRequest>().session
      ?.user.id;
    if (!actor) return next.handle();
    return new Observable((subscriber) =>
      actorContext.run(actor, () => next.handle().subscribe(subscriber)),
    );
  }
}

export async function auditBusiness(
  tx: Prisma.TransactionClient,
  operation: string,
  resourceType: string,
  resourceId: string,
) {
  const actorId = actorContext.getStore();
  if (actorId) {
    await tx.accountAudit.create({
      data: {
        actorId,
        action: 'BUSINESS_OPERATION',
        operation,
        resourceType,
        resourceId,
      },
    });
  }
}

export async function auditResult<T extends { id: string }>(
  tx: Prisma.TransactionClient,
  operation: string,
  resourceType: string,
  row: T,
) {
  await auditBusiness(tx, operation, resourceType, row.id);
  return row;
}
