import { auditBusiness } from '../../audit/business-audit.js';
import { Inject, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import {
  PrismaClient,
  type Prisma,
  type Testimonial,
} from '../../generated/prisma/client.js';
import { mediaUrl } from '../../media/media-reference.js';
import type {
  createTestimonial,
  editTestimonial,
  testimonialsQuery,
} from '../dto/content.dto.js';
import { contentWrite, orderedIds } from './content-write.js';

function view(row: Testimonial) {
  return { ...row, imageUrl: row.mediaId ? mediaUrl(row.mediaId) : null };
}

@Injectable()
export class TestimonialsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  create(data: z.infer<typeof createTestimonial>) {
    return contentWrite(() =>
      this.db.$transaction(async (tx) => {
        const row = await tx.testimonial.create({ data });
        if (row.isPublished)
          await auditBusiness(tx, 'CONTENT_PUBLISHED', 'testimonial', row.id);
        return { testimonial: view(row) };
      }),
    );
  }

  update(id: string, data: z.infer<typeof editTestimonial>) {
    return contentWrite(() =>
      this.db.$transaction(async (tx) => {
        const row = await tx.testimonial.update({ where: { id }, data });
        if (data.isPublished !== undefined)
          await auditBusiness(
            tx,
            data.isPublished ? 'CONTENT_PUBLISHED' : 'CONTENT_UNPUBLISHED',
            'testimonial',
            id,
          );
        return { testimonial: view(row) };
      }),
    );
  }

  reorder(ids: string[]) {
    return contentWrite(() =>
      this.db.$transaction(
        orderedIds(ids).map(({ id, sortOrder }) =>
          this.db.testimonial.update({ where: { id }, data: { sortOrder } }),
        ),
      ),
    );
  }

  async list(
    {
      search,
      offset,
      limit,
      packageId,
      featured,
    }: z.infer<typeof testimonialsQuery>,
    publicOnly = false,
  ) {
    const where: Prisma.TestimonialWhereInput = {
      packageId,
      isFeatured: featured,
      isPublished: publicOnly ? true : undefined,
      OR: search
        ? [
            { customerName: { contains: search } },
            { review: { contains: search } },
          ]
        : undefined,
      AND: publicOnly
        ? [
            {
              OR: [
                { packageId: null },
                {
                  package: {
                    status: 'PUBLISHED',
                    destination: { isActive: true },
                  },
                },
              ],
            },
          ]
        : undefined,
    };
    const [rows, total] = await this.db.$transaction(
      [
        this.db.testimonial.findMany({
          where,
          skip: offset,
          take: limit,
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        }),
        this.db.testimonial.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return { testimonials: rows.map(view), total, offset, limit };
  }
}
