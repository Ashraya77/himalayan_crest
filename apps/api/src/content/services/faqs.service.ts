import { auditBusiness } from '../../audit/business-audit.js';
import { Inject, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { PrismaClient, type Prisma } from '../../generated/prisma/client.js';
import type { createFaq, editFaq, faqsQuery } from '../dto/content.dto.js';
import { contentWrite, orderedIds } from './content-write.js';

@Injectable()
export class FaqsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  create(data: z.infer<typeof createFaq>) {
    return contentWrite(() =>
      this.db.$transaction(async (tx) => {
        const row = await tx.faq.create({ data });
        if (row.isActive)
          await auditBusiness(tx, 'CONTENT_PUBLISHED', 'faq', row.id);
        return { faq: row };
      }),
    );
  }

  update(id: string, data: z.infer<typeof editFaq>) {
    return contentWrite(() =>
      this.db.$transaction(async (tx) => {
        const row = await tx.faq.update({ where: { id }, data });
        if (data.isActive !== undefined)
          await auditBusiness(
            tx,
            data.isActive ? 'CONTENT_PUBLISHED' : 'CONTENT_UNPUBLISHED',
            'faq',
            id,
          );
        return { faq: row };
      }),
    );
  }

  reorder(ids: string[], packageId: string | null) {
    return contentWrite(() =>
      this.db.$transaction(
        orderedIds(ids).map(({ id, sortOrder }) =>
          this.db.faq.update({ where: { id, packageId }, data: { sortOrder } }),
        ),
      ),
    );
  }

  async list(
    { search, offset, limit, packageId, general }: z.infer<typeof faqsQuery>,
    publicOnly = false,
    slug?: string,
  ) {
    const where: Prisma.FaqWhereInput = {
      packageId: general || (publicOnly && !slug) ? null : packageId,
      isActive: publicOnly ? true : undefined,
      package: slug
        ? { slug, status: 'PUBLISHED', destination: { isActive: true } }
        : undefined,
      OR: search
        ? [{ question: { contains: search } }, { answer: { contains: search } }]
        : undefined,
    };
    const [faqs, total] = await this.db.$transaction(
      [
        this.db.faq.findMany({
          where,
          skip: offset,
          take: limit,
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        }),
        this.db.faq.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return { faqs, total, offset, limit };
  }
}
