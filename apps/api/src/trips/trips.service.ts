import { auditResult } from '../audit/business-audit.js';
import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import {
  checkDateRange,
  dateOnly,
} from '../common/validation/reservation.dto.js';
import {
  Prisma,
  PrismaClient,
  type Booking,
  type Trip,
} from '../generated/prisma/client.js';
import {
  AssignmentStatus,
  BookingStatus,
  PackageStatus,
  TripStatus,
  TripType,
  PaymentStatus,
  TripAdvanceStatus,
} from '../generated/prisma/enums.js';
import {
  nepalDate,
  activeAssignments,
  schedulingWrite,
} from '../staff/staff-scheduling.js';
import {
  itineraryInput,
  type CreateTripInput,
  type TripListInput,
  type UpdateTripInput,
} from './dto/trip.dto.js';
import { paymentBalance } from '../finance/services/payments.service.js';
import { departureChecklist } from '../operations/services/departure-checklist.js';
import { AssignmentsService } from './services/assignments.service.js';
import {
  calendarRange,
  lockTrip,
  requireBeforeDeparture,
  requireTrip,
} from './services/trip-state.js';

const bookedStatuses: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.COMPLETED,
];
const readSnapshot = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
};

function validateItinerary(value: unknown, startDate: Date, endDate: Date) {
  checkDateRange(startDate, endDate);
  const parsed = itineraryInput.safeParse(value);
  const days = (endDate.valueOf() - startDate.valueOf()) / 86_400_000 + 1;
  if (
    !parsed.success ||
    parsed.data.length !== days ||
    parsed.data.some(({ dayNumber }, index) => dayNumber !== index + 1)
  ) {
    throw new BadRequestException(
      'Supply a valid itinerary with one consecutively numbered day per trip date.',
    );
  }
  return parsed.data;
}

function checkBookings(
  trip: Pick<Trip, 'packageId' | 'type' | 'startDate' | 'endDate' | 'capacity'>,
  bookings: Booking[],
) {
  if (
    bookings.some(
      (row) =>
        row.packageId !== trip.packageId ||
        row.startDate.valueOf() !== trip.startDate.valueOf() ||
        row.endDate.valueOf() !== trip.endDate.valueOf(),
    )
  ) {
    throw new ConflictException(
      'Attached bookings must match the trip package and its agreed dates.',
    );
  }
  if (trip.type === TripType.PRIVATE && bookings.length > 1)
    throw new ConflictException('A private trip can have one active booking.');
  if (bookings.reduce((sum, row) => sum + row.groupSize, 0) > trip.capacity)
    throw new ConflictException('Trip capacity would be exceeded.');
}

@Injectable()
export class TripsService {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly assignments: AssignmentsService,
  ) {}

  async create(input: CreateTripInput) {
    checkDateRange(input.startDate, input.endDate);
    for (let attempt = 0; attempt < 5; attempt++) {
      const reference =
        'HC-TR-' + randomBytes(10).toString('hex').toUpperCase();
      try {
        return await this.db.$transaction(async (tx) => {
          // Catalog mutations also lock the package before replacing itinerary days.
          await tx.$queryRaw`SELECT id FROM trek_packages WHERE id = ${input.packageId} FOR UPDATE`;
          const pkg = await tx.trekPackage.findUnique({
            where: { id: input.packageId },
            select: {
              status: true,
              durationDays: true,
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
            },
          });
          if (!pkg) throw new NotFoundException('Package not found.');
          if (pkg.status === PackageStatus.ARCHIVED)
            throw new ConflictException(
              'Archived packages cannot schedule new trips.',
            );
          if (pkg.itinerary.length !== pkg.durationDays)
            throw new ConflictException(
              'Complete the package itinerary before scheduling a trip.',
            );
          const itinerarySnapshot = validateItinerary(
            pkg.itinerary.map(({ distanceKm, ...day }) => ({
              ...day,
              distanceKm: distanceKm?.toString() ?? null,
            })),
            input.startDate,
            input.endDate,
          );
          return {
            trip: calendarRange(
              await tx.trip.create({
                data: { ...input, itinerarySnapshot, reference },
              }),
            ),
          };
        }, schedulingWrite);
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002' ||
          !(await this.db.trip.findUnique({
            where: { reference },
            select: { id: true },
          }))
        )
          throw error;
      }
    }
    throw new ConflictException(
      'Could not allocate a trip reference. Try again.',
    );
  }

  async list({
    packageId,
    type,
    status,
    staffMemberId,
    search,
    period,
    from,
    to,
    offset,
    limit,
  }: TripListInput) {
    checkDateRange(from, to);
    const where: Prisma.TripWhereInput = {
      OR: search
        ? [{ title: { contains: search } }, { reference: { contains: search } }]
        : undefined,
      packageId,
      type,
      status,
      endDate: from ? { gte: from } : undefined,
      startDate: to ? { lte: to } : undefined,
      assignments: staffMemberId
        ? {
            some: {
              staffMemberId,
              status: { not: AssignmentStatus.CANCELLED },
            },
          }
        : undefined,
    };
    if (period === 'upcoming') {
      if (from || to || status)
        throw new BadRequestException(
          'Use upcoming separately from dates and status.',
        );
      const today = new Date(nepalDate() + 'T00:00:00.000Z');
      where.startDate = {
        gte: today,
        lt: new Date(today.getTime() + 30 * 86_400_000),
      };
      where.status = { in: ['PLANNED', 'CONFIRMED'] };
    }
    const [rows, total] = await this.db.$transaction(
      [
        this.db.trip.findMany({
          where,
          skip: offset,
          take: limit,
          orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
        }),
        this.db.trip.count({ where }),
      ],
      readSnapshot,
    );
    return { trips: rows.map(calendarRange), total, offset, limit };
  }

  get(id: string) {
    return this.db.$transaction(async (tx) => {
      const trip = await requireTrip(tx, id);
      const bookings = await tx.booking.groupBy({
        by: ['currency'],
        where: { tripId: id, status: { in: bookedStatuses } },
        _sum: { totalAmount: true, groupSize: true },
        orderBy: { currency: 'asc' },
      });
      const roster = await tx.staffAssignment.findMany({
        where: { tripId: id, status: { not: AssignmentStatus.CANCELLED } },
        select: { dailyRate: true, payableDays: true, allowance: true },
      });
      const totalBookedTravelers = bookings.reduce(
        (sum, row) => sum + (row._sum.groupSize ?? 0),
        0,
      );
      return {
        trip: calendarRange(trip),
        totalBookedTravelers,
        remainingCapacity: trip.capacity - totalBookedTravelers,
        assignedStaffCount: roster.length,
        agreedBookingTotals: bookings.map(({ currency, _sum }) => ({
          currency,
          totalAmount: _sum.totalAmount?.toString() ?? '0',
        })),
        agreedStaffCompensationNpr: roster
          .reduce(
            (sum, row) =>
              sum
                .plus(row.dailyRate.times(row.payableDays))
                .plus(row.allowance),
            new Prisma.Decimal(0),
          )
          .toString(),
      };
    }, readSnapshot);
  }

  update(id: string, input: UpdateTripInput) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, id);
      requireBeforeDeparture(trip.status);
      const { notes, ...structure } = input;
      if (Object.keys(structure).length && trip.status !== TripStatus.PLANNED)
        throw new ConflictException(
          'Structural trip changes require a planned trip.',
        );
      if (Object.keys(structure).length) {
        const next = { ...trip, ...structure };
        validateItinerary(next.itinerarySnapshot, next.startDate, next.endDate);
        checkBookings(next, await this.lockBookings(tx, id));
        const roster = await tx.staffAssignment.findMany({
          where: {
            tripId: id,
            status: {
              in: activeAssignments,
            },
          },
          select: { id: true },
          take: 1,
        });
        if (
          (next.startDate.valueOf() !== trip.startDate.valueOf() ||
            next.endDate.valueOf() !== trip.endDate.valueOf()) &&
          (roster.length || (await tx.expense.count({ where: { tripId: id } })))
        ) {
          throw new ConflictException(
            'A trip with active assignments or expense history cannot be rescheduled.',
          );
        }
      }
      return {
        trip: calendarRange(
          await tx.trip.update({
            where: { id },
            data: { ...structure, notes },
          }),
        ),
      };
    }, schedulingWrite);
  }

  attach(id: string, bookingId: string) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, id);
      requireBeforeDeparture(trip.status);
      await this.lockBooking(tx, bookingId);
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!booking) throw new NotFoundException('Booking not found.');
      if (booking.status !== BookingStatus.CONFIRMED)
        throw new ConflictException('Only confirmed bookings can be attached.');
      if (booking.tripId === id) return { booking: calendarRange(booking) };
      if (booking.tripId)
        throw new ConflictException(
          'Detach the booking from its existing trip first.',
        );
      const bookings = await tx.booking.findMany({
        where: { tripId: id, status: BookingStatus.CONFIRMED },
      });
      checkBookings(trip, [...bookings, booking]);
      return {
        booking: calendarRange(
          await tx.booking.update({
            where: { id: bookingId },
            data: { tripId: id },
          }),
        ),
      };
    }, schedulingWrite);
  }

  async detach(id: string, bookingId: string) {
    await this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, id);
      if (trip.status !== TripStatus.CANCELLED)
        requireBeforeDeparture(trip.status);
      await this.lockBooking(tx, bookingId);
      const booking = await tx.booking.findUnique({
        where: { id: bookingId, tripId: id },
      });
      if (!booking) throw new NotFoundException('Trip booking not found.');
      if (
        trip.status === TripStatus.CANCELLED &&
        booking.status !== BookingStatus.CONFIRMED
      ) {
        throw new ConflictException(
          'Only reservations eligible for reassignment can leave a cancelled trip.',
        );
      }
      if (
        await tx.permit.count({
          where: { tripId: id, traveler: { bookingId } },
        })
      )
        throw new ConflictException(
          'Unlink traveler permits before detaching this booking.',
        );
      await tx.booking.update({
        where: { id: bookingId },
        data: { tripId: null },
      });
    }, schedulingWrite);
  }

  async listBookings(tripId: string) {
    await requireTrip(this.db, tripId);
    const bookings = await this.db.booking.findMany({
      where: { tripId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return { bookings: bookings.map(calendarRange) };
  }

  async manifest(tripId: string) {
    await requireTrip(this.db, tripId);
    const bookings = await this.db.booking.findMany({
      where: { tripId, status: { in: bookedStatuses } },
      orderBy: { bookingReference: 'asc' },
      select: {
        bookingReference: true,
        groupSize: true,
        travelers: { orderBy: [{ fullName: 'asc' }, { id: 'asc' }] },
      },
    });
    return {
      bookings: bookings.map((booking) => ({
        ...booking,
        travelers: booking.travelers.map((row) => ({
          ...row,
          dateOfBirth: row.dateOfBirth ? dateOnly(row.dateOfBirth) : null,
        })),
      })),
    };
  }

  transition(
    id: string,
    action: 'confirm' | 'start' | 'complete' | 'cancel',
    reason?: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, id);
      const now = new Date();
      let data: Prisma.TripUpdateInput;
      switch (action) {
        case 'confirm':
        case 'start': {
          const starting = action === 'start';
          if (
            trip.status !==
            (starting ? TripStatus.CONFIRMED : TripStatus.PLANNED)
          )
            throw new ConflictException(
              'Trip cannot make this lifecycle transition.',
            );
          const bookings = await this.lockBookings(tx, id);
          if (starting) {
            const readiness = await this.checkDeparture(
              tx,
              trip,
              bookings,
              true,
            );
            if (!readiness.ready)
              throw new ConflictException({
                message: 'Trip is not ready for departure.',
                readiness,
              });
          } else {
            if (!bookings.length)
              throw new ConflictException(
                'At least one confirmed booking is required.',
              );
            checkBookings(trip, bookings);
            validateItinerary(
              trip.itinerarySnapshot,
              trip.startDate,
              trip.endDate,
            );
            await this.assignments.verifyRoster(tx, trip);
          }
          data = starting
            ? { status: TripStatus.IN_PROGRESS, startedAt: now }
            : { status: TripStatus.CONFIRMED };
          break;
        }
        case 'complete':
          if (trip.status !== TripStatus.IN_PROGRESS)
            throw new ConflictException(
              'Only trips in progress can be completed.',
            );
          await this.lockBookings(tx, id);
          await tx.booking.updateMany({
            where: { tripId: id, status: BookingStatus.CONFIRMED },
            data: { status: BookingStatus.COMPLETED },
          });
          await this.finishRoster(tx, id, AssignmentStatus.COMPLETED);
          data = { status: TripStatus.COMPLETED, completedAt: now };
          break;
        case 'cancel':
          requireBeforeDeparture(trip.status);
          await this.finishRoster(tx, id, AssignmentStatus.CANCELLED);
          data = {
            status: TripStatus.CANCELLED,
            cancelledAt: now,
            cancellationReason: reason,
          };
          break;
      }
      return {
        trip: calendarRange(
          await auditResult(
            tx,
            'TRIP_' + action.toUpperCase(),
            'trip',
            await tx.trip.update({ where: { id }, data }),
          ),
        ),
      };
    }, schedulingWrite);
  }

  departureReadiness(id: string, includeFinance = true) {
    return this.db.$transaction(async (tx) => {
      const trip = await requireTrip(tx, id);
      const bookings = await tx.booking.findMany({
        where: { tripId: id, status: BookingStatus.CONFIRMED },
        include: {
          payments: includeFinance && {
            where: { status: PaymentStatus.RECORDED },
          },
        },
      });
      const readiness = await this.checkDeparture(tx, trip, bookings, false);
      if (!includeFinance) return readiness;
      return {
        ...readiness,
        financeAdvisories: {
          bookingsWithOutstandingBalance: bookings.filter(
            (booking) =>
              paymentBalance(booking, booking.payments).outstandingBalance !==
              '0',
          ).length,
          openOperationalAdvanceCount: await tx.tripAdvance.count({
            where: { tripId: id, status: TripAdvanceStatus.OPEN },
          }),
        },
      };
    }, readSnapshot);
  }

  private async checkDeparture(
    tx: Prisma.TransactionClient,
    trip: Trip,
    bookings: Booking[],
    lock: boolean,
  ) {
    const lifecycleIssues =
      trip.status === TripStatus.CONFIRMED
        ? []
        : ['Only a confirmed trip can depart.'];
    const bookingIssues = bookings.length
      ? []
      : ['At least one confirmed booking is required.'];
    const itineraryIssues: string[] = [];
    try {
      checkBookings(trip, bookings);
    } catch (error) {
      if (!(error instanceof HttpException)) throw error;
      bookingIssues.push(error.message);
    }
    try {
      validateItinerary(trip.itinerarySnapshot, trip.startDate, trip.endDate);
    } catch (error) {
      if (!(error instanceof HttpException)) throw error;
      itineraryIssues.push(error.message);
    }
    const staffIssues = await this.assignments.rosterIssues(tx, trip, lock);
    const travelers = await tx.traveler.findMany({
      where: { bookingId: { in: bookings.map((row) => row.id) } },
      select: {
        id: true,
        bookingId: true,
        fullName: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
      },
    });
    const counts = new Map<string, number>();
    const missingEmergencyContactTravelerIds: string[] = [];
    for (const row of travelers) {
      if (row.fullName.trim())
        counts.set(row.bookingId, (counts.get(row.bookingId) ?? 0) + 1);
      if (
        !row.emergencyContactName?.trim() ||
        !row.emergencyContactPhone?.trim()
      )
        missingEmergencyContactTravelerIds.push(row.id);
    }
    const travelerIssues = bookings.flatMap(({ id, groupSize }) => {
      const complete = counts.get(id) ?? 0;
      return complete === groupSize
        ? []
        : [{ bookingId: id, expected: groupSize, complete }];
    });
    const operations = await departureChecklist(tx, trip, {
      travelers: bookings.length > 0 && travelerIssues.length === 0,
      staff: staffIssues.length === 0,
      emergencyContacts:
        bookings.length > 0 &&
        !travelerIssues.length &&
        !missingEmergencyContactTravelerIds.length,
    });
    const ready = ![
      lifecycleIssues,
      bookingIssues,
      itineraryIssues,
      staffIssues,
      travelerIssues,
      operations.permitIssues,
      operations.incompleteRequiredTasks,
    ].some((issues) => issues.length);
    return {
      tripId: trip.id,
      tripStatus: trip.status,
      ready,
      lifecycleIssues,
      bookingIssues,
      itineraryIssues,
      staffIssues,
      travelerIssues,
      missingEmergencyContactTravelerIds,
      ...operations,
    };
  }

  private async lockBookings(tx: Prisma.TransactionClient, tripId: string) {
    // Trip writes lock the trip, then attached bookings, then staff in ID order.
    // Existing booking writes lock only their booking and read the departure state.
    const ids = await tx.booking.findMany({
      where: { tripId },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    for (const row of ids) await this.lockBooking(tx, row.id);
    return tx.booking.findMany({
      where: { tripId, status: BookingStatus.CONFIRMED },
    });
  }

  private async lockBooking(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id} FOR UPDATE`;
  }

  private async finishRoster(
    tx: Prisma.TransactionClient,
    tripId: string,
    status: AssignmentStatus,
  ) {
    const roster = await this.assignments.lockRoster(tx, tripId);
    if (roster.length) {
      await tx.staffAssignment.updateMany({
        where: { id: { in: roster.map(({ id }) => id) } },
        data: { status },
      });
    }
  }
}
