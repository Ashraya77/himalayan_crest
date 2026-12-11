import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';

export async function contentWrite<T>(write: () => Promise<T>) {
  try {
    return await write();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025')
        throw new NotFoundException('Content not found.');
      if (error.code === 'P2002')
        throw new ConflictException('The slug is already in use.');
      if (error.code === 'P2003')
        throw new ConflictException(
          'A referenced package or media item is unavailable.',
        );
    }
    throw error;
  }
}

export function orderedIds(ids: string[]) {
  return ids
    .map((id, sortOrder) => ({ id, sortOrder }))
    .sort((a, b) => a.id.localeCompare(b.id));
}
