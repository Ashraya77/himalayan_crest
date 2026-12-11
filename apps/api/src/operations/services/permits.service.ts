import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import {
  checkDateRange,
  dateOnly,
} from '../../common/validation/reservation.dto.js';
import {
  PrismaClient,
  type Permit,
  type Prisma,
  type Trip,
} from '../../generated/prisma/client.js';
import {
  BookingStatus,
  PermitStatus,
  TripStatus,
} from '../../generated/prisma/enums.js';
import { nepalDate, schedulingWrite } from '../../staff/staff-scheduling.js';
import {
  lockTrip,
  requireBeforeDeparture,
  requireTrip,
} from '../../trips/services/trip-state.js';
import type { PermitEdit, PermitInput } from '../dto/operations.dto.js';
import { operationalTrips } from './operation-access.js';
import { departurePermitScope, permitIssue } from './permit-readiness.js';

const transitions: Record<PermitStatus, PermitStatus[]> = {
  REQUIRED: [
    PermitStatus.PROCESSING,
    PermitStatus.ISSUED,
    PermitStatus.CANCELLED,
    PermitStatus.NOT_REQUIRED,
  ],
  PROCESSING: [
    PermitStatus.REQUIRED,
    PermitStatus.ISSUED,
    PermitStatus.CANCELLED,
    PermitStatus.NOT_REQUIRED,
  ],
  ISSUED: [
    PermitStatus.EXPIRED,
    PermitStatus.CANCELLED,
    PermitStatus.NOT_REQUIRED,
  ],
  EXPIRED: [
    PermitStatus.PROCESSING,
    PermitStatus.ISSUED,
    PermitStatus.CANCELLED,
    PermitStatus.NOT_REQUIRED,
  ],
  CANCELLED: [PermitStatus.REQUIRED, PermitStatus.NOT_REQUIRED],
  NOT_REQUIRED: [PermitStatus.REQUIRED],
};

function permitView(row: Permit, trip: Trip) {
  return {
    ...row,
    issuedAt: row.issuedAt ? dateOnly(row.issuedAt) : null,
    validFrom: row.validFrom ? dateOnly(row.validFrom) : null,
    validUntil: row.validUntil ? dateOnly(row.validUntil) : null,
    issue: permitIssue(row, trip),
  };
}

@Injectable()
export class PermitsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  list(tripId: string) {
    return this.db.$transaction(
      async (tx) => {
        const trip = await requireTrip(tx, tripId);
        const permits = await tx.permit.findMany({
          where: { tripId },
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
        });
        return { permits: permits.map((row) => permitView(row, trip)) };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async guidePermits(tx: Prisma.TransactionClient, trip: Trip) {
    const active = operationalTrips.includes(trip.status);
    const rows = await tx.permit.findMany({
      where: { tripId: trip.id, ...departurePermitScope },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        status: true,
        travelerId: true,
        traveler: active ? { select: { fullName: true } } : false,
        permitNumber: true,
        issuingAuthority: true,
        issuedAt: true,
        validFrom: true,
        validUntil: true,
      },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      scope: row.travelerId ? 'TRAVELER' : 'GROUP',
      travelerId: active ? row.travelerId : null,
      travelerName: row.traveler?.fullName ?? null,
      permitNumber:
        active && row.status === PermitStatus.ISSUED ? row.permitNumber : null,
      issuingAuthority: row.issuingAuthority,
      validFrom: row.validFrom ? dateOnly(row.validFrom) : null,
      validUntil: row.validUntil ? dateOnly(row.validUntil) : null,
      issue: permitIssue(row, trip),
    }));
  }

  create(tripId: string, input: PermitInput) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      requireBeforeDeparture(trip.status);
      const status = input.status ?? PermitStatus.REQUIRED;
      if (status === PermitStatus.CANCELLED || status === PermitStatus.EXPIRED)
        throw new BadRequestException(
          'A new permit cannot begin expired or cancelled.',
        );
      this.validate({ ...input, status });
      if (input.travelerId)
        await this.checkTraveler(tx, tripId, input.travelerId);
      return {
        permit: permitView(
          await tx.permit.create({ data: { ...input, status, tripId } }),
          trip,
        ),
      };
    }, schedulingWrite);
  }

  update(tripId: string, id: string, input: PermitEdit) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      const row = await tx.permit.findUnique({ where: { id, tripId } });
      if (!row) throw new NotFoundException('Permit not found.');
      if (trip.status === TripStatus.IN_PROGRESS) {
        if (
          input.travelerId !== undefined &&
          input.travelerId !== row.travelerId
        )
          throw new ConflictException(
            'Traveler links are fixed during departure.',
          );
      } else if (!(
        trip.status === TripStatus.CANCELLED &&
        input.travelerId === null &&
        Object.keys(input).length === 1
      )) {
        requireBeforeDeparture(trip.status);
      }
      if (
        input.status &&
        input.status !== row.status &&
        !transitions[row.status].includes(input.status)
      )
        throw new ConflictException(
          'Permit cannot make this status transition.',
        );
      this.validate({ ...row, ...input });
      if (input.travelerId)
        await this.checkTraveler(tx, tripId, input.travelerId);
      return {
        permit: permitView(
          await tx.permit.update({ where: { id }, data: input }),
          trip,
        ),
      };
    }, schedulingWrite);
  }

  private validate(row: PermitInput & { status: PermitStatus }) {
    checkDateRange(row.validFrom, row.validUntil);
    if (row.issuedAt && row.validUntil && row.issuedAt > row.validUntil)
      throw new BadRequestException(
        'Permit issue date cannot follow the validity end date.',
      );
    if (row.issuedAt && dateOnly(row.issuedAt) > nepalDate())
      throw new BadRequestException(
        'Permit issue date cannot be in the future.',
      );
    if (
      row.status === PermitStatus.ISSUED &&
      (!row.permitNumber ||
        !row.issuingAuthority ||
        !row.issuedAt ||
        !row.validFrom ||
        !row.validUntil)
    ) {
      throw new BadRequestException(
        'An issued permit requires a number, authority, issue date, and both validity dates.',
      );
    }
  }

  private async checkTraveler(
    tx: Prisma.TransactionClient,
    tripId: string,
    travelerId: string,
  ) {
    const traveler = await tx.traveler.findUnique({
      where: { id: travelerId },
      select: { bookingId: true },
    });
    if (!traveler) throw new NotFoundException('Trip traveler not found.');
    await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${traveler.bookingId} FOR UPDATE`;
    if (
      !(await tx.traveler.findFirst({
        where: {
          id: travelerId,
          booking: { tripId, status: BookingStatus.CONFIRMED },
        },
        select: { id: true },
      }))
    )
      throw new NotFoundException('Confirmed trip traveler not found.');
  }
}
