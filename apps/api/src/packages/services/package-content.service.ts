import { requireGalleryMedia } from '../../media/media-reference.js';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import {
  Prisma,
  PrismaClient,
  type TrekPackage,
} from '../../generated/prisma/client.js';
import { PackageStatus } from '../../generated/prisma/enums.js';
import type {
  CreateDayInput,
  CreateImageInput,
  UpdateDayInput,
  UpdateImageInput,
} from '../dto/package-content.dto.js';
import {
  PackagesService,
  requireCompleteItinerary,
} from '../packages.service.js';

function checkDayNumber(dayNumber: number, durationDays: number) {
  if (dayNumber > durationDays) {
    throw new BadRequestException(
      'Day number cannot exceed the package duration.',
    );
  }
}

function requireAllIds(ids: string[], current: { id: string }[]) {
  const submitted = new Set(ids);
  if (
    ids.length !== current.length ||
    current.some(({ id }) => !submitted.has(id))
  ) {
    throw new BadRequestException(
      'Supply every item ID for this package exactly once.',
    );
  }
}

function requireDraftForStructure(current: TrekPackage) {
  if (current.status === PackageStatus.PUBLISHED) {
    throw new ConflictException(
      'Unpublish the package or replace the complete itinerary.',
    );
  }
}

@Injectable()
export class PackageContentService {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly packages: PackagesService,
  ) {}

  async listDays(packageId: string) {
    const found = await this.db.trekPackage.findUnique({
      where: { id: packageId },
      select: { itinerary: { orderBy: { dayNumber: 'asc' } } },
    });
    if (!found) throw new NotFoundException('Package not found.');
    return found;
  }

  async addDay(packageId: string, data: CreateDayInput) {
    return this.packages.edit(packageId, async (tx, current) => {
      requireDraftForStructure(current);
      checkDayNumber(data.dayNumber, current.durationDays);
      await this.requireUnusedDay(tx, packageId, data.dayNumber);
      return {
        day: await tx.itineraryDay.create({ data: { ...data, packageId } }),
      };
    });
  }

  async updateDay(packageId: string, dayId: string, data: UpdateDayInput) {
    return this.packages.edit(packageId, async (tx, current) => {
      const day = await tx.itineraryDay.findUnique({
        where: { id: dayId, packageId },
      });
      if (!day) throw new NotFoundException('Itinerary day not found.');
      if (data.dayNumber !== undefined && data.dayNumber !== day.dayNumber) {
        requireDraftForStructure(current);
        checkDayNumber(data.dayNumber, current.durationDays);
        await this.requireUnusedDay(tx, packageId, data.dayNumber);
      }
      return {
        day: await tx.itineraryDay.update({
          where: { id: dayId, packageId },
          data,
        }),
      };
    });
  }

  async removeDay(packageId: string, dayId: string) {
    await this.packages.edit(packageId, async (tx, current) => {
      requireDraftForStructure(current);
      const removed = await tx.itineraryDay.deleteMany({
        where: { id: dayId, packageId },
      });
      if (!removed.count)
        throw new NotFoundException('Itinerary day not found.');
    });
  }

  async reorderDays(packageId: string, ids: string[]) {
    return this.packages.edit(packageId, async (tx) => {
      const current = await tx.itineraryDay.findMany({
        where: { packageId },
        select: { id: true },
      });
      requireAllIds(ids, current);
      // Temporary negative positions avoid immediate unique-key collisions in MariaDB.
      await tx.itineraryDay.updateMany({
        where: { packageId },
        data: { dayNumber: { multiply: -1 } },
      });
      for (const [index, id] of ids.entries()) {
        await tx.itineraryDay.update({
          where: { id, packageId },
          data: { dayNumber: index + 1 },
        });
      }
      return {
        itinerary: await tx.itineraryDay.findMany({
          where: { packageId },
          orderBy: { dayNumber: 'asc' },
        }),
      };
    });
  }

  async replaceDays(packageId: string, days: CreateDayInput[]) {
    return this.packages.edit(packageId, async (tx, current) => {
      const ordered = [...days].sort(
        (left, right) => left.dayNumber - right.dayNumber,
      );
      const last = ordered.at(-1);
      if (last) checkDayNumber(last.dayNumber, current.durationDays);
      if (current.status === PackageStatus.PUBLISHED) {
        requireCompleteItinerary(ordered, current.durationDays);
      }
      await tx.itineraryDay.deleteMany({ where: { packageId } });
      if (days.length)
        await tx.itineraryDay.createMany({
          data: ordered.map((day) => ({ ...day, packageId })),
        });
      return {
        itinerary: await tx.itineraryDay.findMany({
          where: { packageId },
          orderBy: { dayNumber: 'asc' },
        }),
      };
    });
  }

  async listImages(packageId: string) {
    const found = await this.db.trekPackage.findUnique({
      where: { id: packageId },
      select: { images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } },
    });
    if (!found) throw new NotFoundException('Package not found.');
    return found;
  }

  async addImage(packageId: string, data: CreateImageInput) {
    return this.packages.edit(packageId, async (tx) => {
      const { _max } = await tx.packageImage.aggregate({
        where: { packageId },
        _max: { sortOrder: true },
      });
      const image = await tx.packageImage.create({
        data: {
          ...data,
          mediaId: await requireGalleryMedia(tx, data.imageUrl),
          packageId,
          sortOrder: (_max.sortOrder ?? 0) + 1,
        },
      });
      return { image };
    });
  }

  async updateImage(
    packageId: string,
    imageId: string,
    data: UpdateImageInput,
  ) {
    return this.packages.edit(packageId, async (tx) => {
      const found = await tx.packageImage.findUnique({
        where: { id: imageId, packageId },
        select: { id: true },
      });
      if (!found) throw new NotFoundException('Package image not found.');
      return {
        image: await tx.packageImage.update({
          where: { id: imageId, packageId },
          data: {
            ...data,
            mediaId: await requireGalleryMedia(tx, data.imageUrl),
          },
        }),
      };
    });
  }

  async removeImage(packageId: string, imageId: string) {
    await this.packages.edit(packageId, async (tx) => {
      const removed = await tx.packageImage.deleteMany({
        where: { id: imageId, packageId },
      });
      if (!removed.count)
        throw new NotFoundException('Package image not found.');
    });
  }

  async reorderImages(packageId: string, ids: string[]) {
    return this.packages.edit(packageId, async (tx) => {
      const current = await tx.packageImage.findMany({
        where: { packageId },
        select: { id: true },
      });
      requireAllIds(ids, current);
      for (const [index, id] of ids.entries()) {
        await tx.packageImage.update({
          where: { id, packageId },
          data: { sortOrder: index + 1 },
        });
      }
      return {
        images: await tx.packageImage.findMany({
          where: { packageId },
          orderBy: { sortOrder: 'asc' },
        }),
      };
    });
  }

  private async requireUnusedDay(
    tx: Prisma.TransactionClient,
    packageId: string,
    dayNumber: number,
  ) {
    const existing = await tx.itineraryDay.findUnique({
      where: { packageId_dayNumber: { packageId, dayNumber } },
      select: { id: true },
    });
    if (existing)
      throw new ConflictException(
        'This itinerary day number is already in use.',
      );
  }
}
