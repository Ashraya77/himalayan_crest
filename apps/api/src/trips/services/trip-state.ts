import { ConflictException, NotFoundException } from '@nestjs/common';
import { dateOnly } from '../../common/validation/reservation.dto.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { TripStatus } from '../../generated/prisma/enums.js';

export function calendarRange<T extends { startDate: Date; endDate: Date }>(
  row: T,
) {
  return {
    ...row,
    startDate: dateOnly(row.startDate),
    endDate: dateOnly(row.endDate),
  };
}

export async function requireTrip(tx: Prisma.TransactionClient, id: string) {
  const trip = await tx.trip.findUnique({ where: { id } });
  if (!trip) throw new NotFoundException('Trip not found.');
  return trip;
}

export async function lockTrip(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM trips WHERE id = ${id} FOR UPDATE`;
  return requireTrip(tx, id);
}

export function requireBeforeDeparture(status: TripStatus) {
  if (status !== TripStatus.PLANNED && status !== TripStatus.CONFIRMED) {
    throw new ConflictException(
      'This change is only available before departure.',
    );
  }
}
