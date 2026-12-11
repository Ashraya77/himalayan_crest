import { z } from 'zod';
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { imageUrlInput } from '../common/validation/catalog.dto.js';

const managedMedia =
  /^\/api\/v1\/media\/([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})\/file$/i;
export const mediaUrl = (id: string) => '/api/v1/media/' + id + '/file';
export const catalogImageUrl = z.union([
  imageUrlInput,
  z.string().regex(managedMedia),
]);

export function catalogMediaId(url: string | null | undefined) {
  if (url === undefined) return undefined;
  if (url === null) return null;
  return (
    managedMedia
      .exec(new URL(url, 'http://localhost').pathname)?.[1]
      ?.toLowerCase() ?? null
  );
}

export async function requireGalleryMedia(
  tx: Prisma.TransactionClient,
  url: string | undefined,
) {
  const id = catalogMediaId(url);
  if (id) {
    const rows = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM media WHERE id = ${id} FOR UPDATE`;
    if (!rows.length) throw new NotFoundException('Media not found.');
  }
  return id;
}
