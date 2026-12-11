import { catalogMediaId } from '../media/media-reference.js';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type {
  CreateDestinationInput,
  ListDestinationsInput,
  UpdateDestinationInput,
} from './dto/destination.dto.js';

const publicDestinationFields = {
  id: true,
  name: true,
  slug: true,
  description: true,
  coverImageUrl: true,
} satisfies Prisma.DestinationSelect;

@Injectable()
export class DestinationsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async create(input: CreateDestinationInput) {
    try {
      return {
        destination: await this.db.destination.create({
          data: { ...input, coverMediaId: catalogMediaId(input.coverImageUrl) },
        }),
      };
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async list(
    {
      offset,
      limit,
      search,
      sortBy,
      direction,
      isActive,
    }: ListDestinationsInput,
    publicOnly: boolean,
  ) {
    const where: Prisma.DestinationWhereInput = {
      isActive: publicOnly ? true : isActive,
    };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { slug: { contains: search } },
      ];
    }
    const find = {
      where,
      orderBy: [
        { [sortBy]: direction },
        { id: 'asc' },
      ] satisfies Prisma.DestinationOrderByWithRelationInput[],
      skip: offset,
      take: limit,
    };
    const [destinations, total] = await this.db.$transaction(
      [
        publicOnly
          ? this.db.destination.findMany({
              ...find,
              select: publicDestinationFields,
            })
          : this.db.destination.findMany(find),
        this.db.destination.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return { destinations, offset, limit, total };
  }

  async get(id: string) {
    const destination = await this.db.destination.findUnique({ where: { id } });
    if (!destination) throw new NotFoundException('Destination not found.');
    return { destination };
  }

  async update(
    id: string,
    data: UpdateDestinationInput | { isActive: boolean },
  ) {
    try {
      return {
        destination: await this.db.destination.update({
          where: { id },
          data: {
            ...data,
            coverMediaId:
              'coverImageUrl' in data
                ? catalogMediaId(data.coverImageUrl)
                : undefined,
          },
        }),
      };
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  private handleWriteError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002')
        throw new ConflictException('Destination slug is already in use.');
      if (error.code === 'P2003')
        throw new ConflictException('Referenced media is unavailable.');
      if (error.code === 'P2025')
        throw new NotFoundException('Destination not found.');
    }
    throw error;
  }
}
