import { Controller, Get, Header, Inject, Module, Query } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '@thallesp/nestjs-better-auth';
import { z } from 'zod';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { ApiReservationPage } from '../common/reservation-http.js';
import { paginationFields } from '../common/validation/catalog.dto.js';
import { ZodValidation } from '../common/validation/zod-validation.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { BusinessAuditContext } from './business-audit.js';

const page = z.strictObject({
  offset: paginationFields.offset,
  limit: paginationFields.limit,
});

@ApiTags('Audit')
@ApiCookieAuth('session')
@Controller('audit')
export class AuditController {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  @Get('business')
  @Roles(['admin'])
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  async business(
    @Query(new ZodValidation(page)) { offset, limit }: z.infer<typeof page>,
  ) {
    const where = { action: 'BUSINESS_OPERATION' } as const;
    const [events, total] = await this.db.$transaction([
      this.db.accountAudit.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          actorId: true,
          operation: true,
          resourceType: true,
          resourceId: true,
          createdAt: true,
        },
      }),
      this.db.accountAudit.count({ where }),
    ]);
    return { events, total, offset, limit };
  }

  @Get('technical')
  @Roles(['super_admin'])
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  async technical(
    @Query(new ZodValidation(page)) { offset, limit }: z.infer<typeof page>,
  ) {
    const where = { action: { not: 'BUSINESS_OPERATION' } } as const;
    const [events, total] = await this.db.$transaction([
      this.db.accountAudit.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          actorId: true,
          targetId: true,
          action: true,
          role: true,
          previousRole: true,
          createdAt: true,
        },
      }),
      this.db.accountAudit.count({ where }),
    ]);
    return { events, total, offset, limit };
  }
}

@Module({
  controllers: [AuditController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: BusinessAuditContext }],
})
export class AuditModule {}
