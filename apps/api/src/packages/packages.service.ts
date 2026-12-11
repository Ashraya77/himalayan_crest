import { catalogMediaId } from '../media/media-reference.js';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import {
  Prisma,
  PrismaClient,
  type TrekPackage,
} from '../generated/prisma/client.js';
import { PackageStatus } from '../generated/prisma/enums.js';
import { isoCurrencies } from '../common/validation/iso-currencies.js';
import type {
  AdminPackagesInput,
  CreatePackageInput,
  PublicPackagesInput,
  UpdatePackageInput,
} from './dto/package.dto.js';

const publicVisibility = {
  status: PackageStatus.PUBLISHED,
  publishedAt: { not: null },
  destination: { isActive: true },
} satisfies Prisma.TrekPackageWhereInput;

const publicSummary = {
  id: true,
  destination: { select: { name: true, slug: true } },
  title: true,
  slug: true,
  summary: true,
  type: true,
  difficulty: true,
  durationDays: true,
  maxAltitudeMeters: true,
  startingPrice: true,
  currency: true,
  coverImageUrl: true,
  isFeatured: true,
  publishedAt: true,
} satisfies Prisma.TrekPackageSelect;

const publicDetail = {
  ...publicSummary,
  description: true,
  minGroupSize: true,
  maxGroupSize: true,
  startingLocation: true,
  endingLocation: true,
  accommodation: true,
  meals: true,
  transportation: true,
  bestMonths: true,
  highlights: true,
  inclusions: true,
  exclusions: true,
  metaTitle: true,
  metaDescription: true,
  itinerary: {
    orderBy: { dayNumber: 'asc' },
    select: {
      dayNumber: true,
      title: true,
      description: true,
      startingLocation: true,
      endingLocation: true,
      altitudeMeters: true,
      walkingDurationMinutes: true,
      distanceKm: true,
      accommodation: true,
      meals: true,
    },
  },
  images: {
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { imageUrl: true, altText: true, caption: true, sortOrder: true },
  },
} satisfies Prisma.TrekPackageSelect;

const consistentRead = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
};

function checkGroupSizes(
  min: number | null | undefined,
  max: number | null | undefined,
) {
  if (min != null && max != null && min > max) {
    throw new BadRequestException(
      'Minimum group size cannot exceed maximum group size.',
    );
  }
}

export function requireCompleteItinerary(
  days: { dayNumber: number }[],
  durationDays: number,
) {
  if (
    days.length !== durationDays ||
    days.some((day, index) => day.dayNumber !== index + 1)
  ) {
    throw new ConflictException(
      'A published package requires itinerary days 1 through durationDays.',
    );
  }
}

@Injectable()
export class PackagesService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async create(data: CreatePackageInput) {
    checkGroupSizes(data.minGroupSize, data.maxGroupSize);
    try {
      return {
        package: await this.db.trekPackage.create({
          data: { ...data, coverMediaId: catalogMediaId(data.coverImageUrl) },
        }),
      };
    } catch (error) {
      this.handleWriteError(error, catalogMediaId(data.coverImageUrl) != null);
    }
  }

  async list(
    query: PublicPackagesInput | AdminPackagesInput,
    publicOnly: boolean,
    featuredOnly = false,
  ) {
    const {
      offset,
      limit,
      search,
      type,
      difficulty,
      minDurationDays,
      maxDurationDays,
      sortBy,
      direction,
    } = query;
    if (
      minDurationDays !== undefined &&
      maxDurationDays !== undefined &&
      minDurationDays > maxDurationDays
    ) {
      throw new BadRequestException(
        'Minimum duration cannot exceed maximum duration.',
      );
    }

    const where: Prisma.TrekPackageWhereInput = { type, difficulty };
    if (publicOnly) {
      Object.assign(where, publicVisibility);
      if ('destination' in query && query.destination) {
        where.destination = { isActive: true, slug: query.destination };
      }
      if (featuredOnly) where.isFeatured = true;
    } else if (
      'destinationId' in query ||
      'status' in query ||
      'isFeatured' in query
    ) {
      where.destinationId = query.destinationId;
      where.status = query.status;
      where.isFeatured = query.isFeatured;
    }
    if (minDurationDays !== undefined || maxDurationDays !== undefined) {
      where.durationDays = { gte: minDurationDays, lte: maxDurationDays };
    }
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { slug: { contains: search } },
        { summary: { contains: search } },
      ];
    }

    const find = {
      where,
      skip: offset,
      take: limit,
      orderBy: [
        { [sortBy ?? (publicOnly ? 'publishedAt' : 'createdAt')]: direction },
        { id: 'asc' },
      ] satisfies Prisma.TrekPackageOrderByWithRelationInput[],
    };
    const [packages, total] = await this.db.$transaction(
      [
        publicOnly
          ? this.db.trekPackage.findMany({ ...find, select: publicSummary })
          : this.db.trekPackage.findMany(find),
        this.db.trekPackage.count({ where }),
      ],
      consistentRead,
    );
    return { packages, offset, limit, total };
  }

  async get(id: string) {
    const found = await this.db.trekPackage.findUnique({
      where: { id },
      include: {
        itinerary: { orderBy: { dayNumber: 'asc' } },
        images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
      },
    });
    if (!found) throw new NotFoundException('Package not found.');
    return { package: found };
  }

  async getPublic(slug: string) {
    const found = await this.db.$transaction(
      (tx) =>
        tx.trekPackage.findFirst({
          where: { slug, ...publicVisibility },
          select: publicDetail,
        }),
      consistentRead,
    );
    if (!found) throw new NotFoundException('Package not found.');
    return { package: found };
  }

  async update(id: string, data: UpdatePackageInput) {
    try {
      return await this.edit(id, async (tx, current) => {
        checkGroupSizes(
          data.minGroupSize === undefined
            ? current.minGroupSize
            : data.minGroupSize,
          data.maxGroupSize === undefined
            ? current.maxGroupSize
            : data.maxGroupSize,
        );
        if (
          data.destinationId &&
          data.destinationId !== current.destinationId
        ) {
          await this.requireDestination(
            tx,
            data.destinationId,
            current.status === PackageStatus.PUBLISHED,
          );
        }
        if (
          data.durationDays !== undefined &&
          data.durationDays !== current.durationDays
        ) {
          if (current.status === PackageStatus.PUBLISHED) {
            throw new ConflictException(
              'Unpublish the package before changing its duration.',
            );
          }
          const outside = await tx.itineraryDay.findFirst({
            where: { packageId: id, dayNumber: { gt: data.durationDays } },
            select: { id: true },
          });
          if (outside)
            throw new ConflictException(
              'Remove itinerary days outside the new duration first.',
            );
        }
        return {
          package: await tx.trekPackage.update({
            where: { id },
            data: { ...data, coverMediaId: catalogMediaId(data.coverImageUrl) },
          }),
        };
      });
    } catch (error) {
      this.handleWriteError(error, catalogMediaId(data.coverImageUrl) != null);
    }
  }

  async setStatus(id: string, status: PackageStatus) {
    return this.edit(id, async (tx, current) => {
      if (current.status === status) return { package: current };
      if (status === PackageStatus.PUBLISHED) {
        await this.requireDestination(tx, current.destinationId, true);
        if (
          ![current.title, current.summary, current.description].every(
            (value) => value.trim(),
          ) ||
          !isoCurrencies.has(current.currency) ||
          current.startingPrice.isNegative()
        ) {
          throw new ConflictException(
            'Complete the essential package information before publishing.',
          );
        }
        const days = await tx.itineraryDay.findMany({
          where: { packageId: id },
          orderBy: { dayNumber: 'asc' },
          select: { dayNumber: true, title: true, description: true },
        });
        requireCompleteItinerary(days, current.durationDays);
        if (days.some((day) => !day.title.trim() || !day.description.trim())) {
          throw new ConflictException(
            'Each itinerary day must have a title and description.',
          );
        }
      }
      return {
        package: await tx.trekPackage.update({
          where: { id },
          data: {
            status,
            publishedAt:
              status === PackageStatus.PUBLISHED
                ? new Date()
                : status === PackageStatus.DRAFT
                  ? null
                  : current.publishedAt,
          },
        }),
      };
    });
  }

  async setFeatured(id: string, isFeatured: boolean) {
    return this.edit(id, async (tx) => ({
      package: await tx.trekPackage.update({
        where: { id },
        data: { isFeatured },
      }),
    }));
  }

  async edit<T>(
    id: string,
    change: (tx: Prisma.TransactionClient, current: TrekPackage) => Promise<T>,
  ) {
    return this.db.$transaction(
      async (tx) => {
        // The parent row serializes writes across the package, itinerary and gallery.
        await tx.$queryRaw`SELECT id FROM trek_packages WHERE id = ${id} FOR UPDATE`;
        const current = await tx.trekPackage.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('Package not found.');
        if (current.status === PackageStatus.ARCHIVED) {
          throw new ConflictException('Archived packages are read-only.');
        }
        return change(tx, current);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async requireDestination(
    tx: Prisma.TransactionClient,
    id: string,
    mustBeActive: boolean,
  ) {
    await tx.$queryRaw`SELECT id FROM destinations WHERE id = ${id} FOR UPDATE`;
    const destination = await tx.destination.findUnique({
      where: { id },
      select: { isActive: true },
    });
    if (!destination) throw new NotFoundException('Destination not found.');
    if (mustBeActive && !destination.isActive) {
      throw new ConflictException(
        'Published packages require an active destination.',
      );
    }
  }

  private handleWriteError(error: unknown, hasManagedCover: boolean): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002')
        throw new ConflictException('Package slug is already in use.');
      if (error.code === 'P2003')
        throw new NotFoundException(
          hasManagedCover
            ? 'Referenced destination or media not found.'
            : 'Destination not found.',
        );
    }
    throw error;
  }
}
