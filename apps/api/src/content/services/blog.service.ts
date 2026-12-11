import { auditResult } from '../../audit/business-audit.js';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { PublicationStatus } from '../../generated/prisma/enums.js';
import { mediaUrl } from '../../media/media-reference.js';
import type { blogQuery, createBlog, editBlog } from '../dto/content.dto.js';
import { contentWrite } from './content-write.js';

const overview = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  coverMediaId: true,
  authorName: true,
  tags: true,
  status: true,
  isFeatured: true,
  metaTitle: true,
  metaDescription: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BlogPostSelect;

function view<T extends { coverMediaId: string | null }>(row: T) {
  return {
    ...row,
    coverImageUrl: row.coverMediaId ? mediaUrl(row.coverMediaId) : null,
    contentFormat: 'plain-text',
  };
}

@Injectable()
export class BlogService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  create(input: z.infer<typeof createBlog>) {
    return contentWrite(async () => ({
      post: view(
        await this.db.blogPost.create({
          data: { ...input, tags: input.tags ?? [] },
        }),
      ),
    }));
  }

  update(id: string, data: z.infer<typeof editBlog>) {
    return contentWrite(async () => ({
      post: view(await this.db.blogPost.update({ where: { id }, data })),
    }));
  }

  setStatus(id: string, status: PublicationStatus) {
    return contentWrite(() =>
      this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM blog_posts WHERE id = ${id} FOR UPDATE`;
        const post = await tx.blogPost.findUnique({ where: { id } });
        if (!post) throw new NotFoundException('Article not found.');
        if (post.status === status) return { post: view(post) };
        return {
          post: view(
            await auditResult(
              tx,
              'BLOG_' + status,
              'blog_post',
              await tx.blogPost.update({
                where: { id },
                data: {
                  status,
                  publishedAt:
                    status === PublicationStatus.PUBLISHED ? new Date() : null,
                },
              }),
            ),
          ),
        };
      }),
    );
  }

  async get(identifier: string, publicOnly = false) {
    const post = await this.db.blogPost.findUnique({
      where: publicOnly
        ? { slug: identifier, status: PublicationStatus.PUBLISHED }
        : { id: identifier },
    });
    if (!post) throw new NotFoundException('Article not found.');
    return { post: view(post) };
  }

  async list(
    { search, offset, limit, status }: z.infer<typeof blogQuery>,
    publicOnly = false,
    featured = false,
  ) {
    const where: Prisma.BlogPostWhereInput = {
      status: publicOnly ? PublicationStatus.PUBLISHED : status,
      isFeatured: featured ? true : undefined,
      OR: search
        ? [{ title: { contains: search } }, { excerpt: { contains: search } }]
        : undefined,
    };
    const [rows, total] = await this.db.$transaction(
      [
        this.db.blogPost.findMany({
          where,
          select: overview,
          skip: offset,
          take: limit,
          orderBy: [
            { publishedAt: 'desc' },
            { createdAt: 'desc' },
            { id: 'asc' },
          ],
        }),
        this.db.blogPost.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return { posts: rows.map(view), total, offset, limit };
  }
}
