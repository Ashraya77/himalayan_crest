import { auditResult } from '../../audit/business-audit.js';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import {
  AssignmentStatus,
  BookingStatus,
  TripStatus,
} from '../../generated/prisma/enums.js';
import {
  guideProfileWhere,
  lockStaffRow,
  nepalDate,
  schedulingWrite,
} from '../../staff/staff-scheduling.js';
import type { GuideAssignmentInput } from '../dto/trip.dto.js';
import { calendarRange, lockTrip } from './trip-state.js';

const guideTripSummary = {
  id: true,
  reference: true,
  title: true,
  startDate: true,
  endDate: true,
  status: true,
} satisfies Prisma.TripSelect;
const ownAssignment = {
  id: true,
  role: true,
  status: true,
  startDate: true,
  endDate: true,
  dailyRate: true,
  payableDays: true,
  allowance: true,
} satisfies Prisma.StaffAssignmentSelect;
const operationalStatuses: TripStatus[] = [
  TripStatus.CONFIRMED,
  TripStatus.IN_PROGRESS,
];
const historical: Prisma.StaffAssignmentWhereInput[] = [
  { status: { in: [AssignmentStatus.CANCELLED, AssignmentStatus.COMPLETED] } },
  { trip: { status: { in: [TripStatus.CANCELLED, TripStatus.COMPLETED] } } },
];

function ownCompensation(row: {
  dailyRate: Prisma.Decimal;
  payableDays: number;
  allowance: Prisma.Decimal;
}) {
  return {
    currency: 'NPR',
    dailyRate: row.dailyRate.toString(),
    payableDays: row.payableDays,
    allowance: row.allowance.toString(),
    agreedTotal: row.dailyRate
      .times(row.payableDays)
      .plus(row.allowance)
      .toString(),
  };
}

@Injectable()
export class GuideTripsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  list(userId: string, { offset, limit, period }: GuideAssignmentInput) {
    const today = new Date(nepalDate() + 'T00:00:00.000Z');
    return this.db.$transaction(
      async (tx) => {
        const staff = await tx.staffMember.findFirst({
          where: guideProfileWhere(userId),
          select: { id: true },
        });
        if (!staff)
          throw new ForbiddenException(
            'An active guide staff profile is required.',
          );
        const where: Prisma.StaffAssignmentWhereInput = {
          staffMemberId: staff.id,
        };
        if (period === 'historical')
          where.OR = [...historical, { endDate: { lt: today } }];
        if (period === 'upcoming') {
          where.NOT = { OR: historical };
          where.startDate = { gt: today };
        }
        if (period === 'current') {
          where.NOT = { OR: historical };
          where.startDate = { lte: today };
          where.endDate = { gte: today };
        }
        const rows = await tx.staffAssignment.findMany({
          where,
          skip: offset,
          take: limit,
          orderBy: [{ startDate: 'desc' }, { id: 'asc' }],
          select: { ...ownAssignment, trip: { select: guideTripSummary } },
        });
        const total = await tx.staffAssignment.count({ where });
        return {
          assignments: rows.map(
            ({ trip, dailyRate, payableDays, allowance, ...row }) => ({
              ...calendarRange(row),
              trip: calendarRange(trip),
              compensation: ownCompensation({
                dailyRate,
                payableDays,
                allowance,
              }),
            }),
          ),
          total,
          offset,
          limit,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async detail(
    userId: string,
    tripId: string,
    tx: Prisma.TransactionClient = this.db,
  ) {
    const trip = await tx.trip.findFirst({
      where: this.visibleTrip(userId, tripId),
      select: guideTripSummary,
    });
    if (!trip) throw new NotFoundException('Assigned trip not found.');
    return { trip: calendarRange(trip) };
  }

  async itinerary(
    userId: string,
    tripId: string,
    tx: Prisma.TransactionClient = this.db,
  ) {
    const trip = await tx.trip.findFirst({
      where: this.visibleTrip(userId, tripId),
      select: { itinerarySnapshot: true },
    });
    if (!trip) throw new NotFoundException('Assigned trip not found.');
    return trip;
  }

  async manifest(
    userId: string,
    tripId: string,
    tx: Prisma.TransactionClient = this.db,
  ) {
    const trip = await tx.trip.findFirst({
      where: {
        id: tripId,
        status: { in: operationalStatuses },
        assignments: {
          some: {
            status: AssignmentStatus.ACCEPTED,
            staffMember: guideProfileWhere(userId),
          },
        },
      },
      select: {
        bookings: {
          where: { status: BookingStatus.CONFIRMED },
          select: {
            travelers: {
              select: {
                fullName: true,
                dietaryRequirements: true,
                specialRequirements: true,
                emergencyContactName: true,
                emergencyContactPhone: true,
              },
            },
          },
        },
      },
    });
    if (!trip) throw new NotFoundException('Traveler manifest not available.');
    const travelers = trip.bookings.flatMap((row) => row.travelers);
    return {
      travelers: travelers.sort((a, b) => a.fullName.localeCompare(b.fullName)),
    };
  }

  async compensation(userId: string, id: string) {
    const row = await this.db.staffAssignment.findFirst({
      where: { id, staffMember: guideProfileWhere(userId) },
      select: { dailyRate: true, payableDays: true, allowance: true },
    });
    if (!row) throw new NotFoundException('Assignment not found.');
    return { compensation: ownCompensation(row) };
  }

  accept(userId: string, id: string) {
    return this.db.$transaction(async (tx) => {
      const assignment = await tx.staffAssignment.findFirst({
        where: { id, staffMember: guideProfileWhere(userId) },
        select: { tripId: true, staffMemberId: true },
      });
      if (!assignment) throw new NotFoundException('Assignment not found.');
      const trip = await lockTrip(tx, assignment.tripId);
      await lockStaffRow(tx, assignment.staffMemberId);
      const row = await tx.staffAssignment.findFirst({
        where: { id, staffMember: guideProfileWhere(userId) },
        select: ownAssignment,
      });
      if (!row) throw new NotFoundException('Assignment not found.');
      if (
        trip.status === TripStatus.COMPLETED ||
        trip.status === TripStatus.CANCELLED ||
        row.status === AssignmentStatus.COMPLETED ||
        row.status === AssignmentStatus.CANCELLED
      ) {
        throw new ConflictException('Only active assignments can be accepted.');
      }
      const updated =
        row.status === AssignmentStatus.ACCEPTED
          ? row
          : await auditResult(
              tx,
              'ASSIGNMENT_ACCEPTED',
              'staff_assignment',
              await tx.staffAssignment.update({
                where: { id },
                data: { status: AssignmentStatus.ACCEPTED },
                select: ownAssignment,
              }),
            );
      const { dailyRate, payableDays, allowance, ...fields } = updated;
      return {
        assignment: {
          ...calendarRange(fields),
          compensation: ownCompensation({ dailyRate, payableDays, allowance }),
        },
      };
    }, schedulingWrite);
  }

  private visibleTrip(userId: string, id: string): Prisma.TripWhereInput {
    return {
      id,
      status: { not: TripStatus.CANCELLED },
      assignments: {
        some: {
          status: { not: AssignmentStatus.CANCELLED },
          staffMember: guideProfileWhere(userId),
        },
      },
    };
  }
}
