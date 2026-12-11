import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { dateOnly } from '../common/validation/reservation.dto.js';
import { money, sumMoney } from '../finance/services/finance-support.js';
import { compensationBalance } from '../finance/services/staff-payments.service.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { guideProfileWhere } from '../staff/staff-scheduling.js';
import { GuideTripsService } from '../trips/services/guide-trips.service.js';
import { calendarRange } from '../trips/services/trip-state.js';
import { localToday } from './report-period.js';

@Injectable()
export class GuideDashboardService {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly guideTrips: GuideTripsService,
  ) {}

  async get(userId: string) {
    const today = localToday();
    const profile = await this.db.staffMember.findFirst({
      where: guideProfileWhere(userId),
      select: {
        id: true,
        fullName: true,
        type: true,
        photoUrl: true,
        licenseExpiresAt: true,
      },
    });
    if (!profile)
      throw new ForbiddenException(
        'An active guide staff profile is required.',
      );
    // Every query retains the active-account and assignment predicate.
    const ownAssignment = {
      staffMemberId: profile.id,
      staffMember: guideProfileWhere(userId),
    };
    const [
      upcoming,
      current,
      tasks,
      updates,
      expenses,
      advances,
      wages,
      unavailability,
    ] = await Promise.all([
      this.guideTrips.list(userId, { offset: 0, limit: 5, period: 'upcoming' }),
      this.db.staffAssignment.findFirst({
        where: {
          ...ownAssignment,
          status: 'ACCEPTED',
          trip: { status: 'IN_PROGRESS' },
        },
        select: { id: true, tripId: true },
        orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      }),
      this.db.tripTask.findMany({
        where: {
          status: 'PENDING',
          assignedStaffAssignment: { ...ownAssignment, status: 'ACCEPTED' },
          trip: { status: { in: ['PLANNED', 'CONFIRMED'] } },
          category: { not: 'FINANCE' },
        },
        select: {
          id: true,
          tripId: true,
          title: true,
          dueDate: true,
          isRequired: true,
        },
        take: 10,
        orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
      }),
      this.db.tripUpdate.findMany({
        where: { staffAssignment: ownAssignment },
        take: 5,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          tripId: true,
          status: true,
          title: true,
          dayNumber: true,
          createdAt: true,
        },
      }),
      this.db.expense.groupBy({
        by: ['status'],
        where: { submittedById: userId, staffAssignment: ownAssignment },
        _count: { _all: true },
      }),
      this.db.tripAdvance.findMany({
        where: { staffAssignment: ownAssignment, status: 'OPEN' },
        take: 10,
        orderBy: [{ issuedAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          tripId: true,
          reference: true,
          amount: true,
          returnedAmount: true,
          issuedAt: true,
        },
      }),
      this.db.staffPayment.groupBy({
        by: ['type'],
        where: { staffAssignment: ownAssignment, status: 'RECORDED' },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.db.staffAvailability.findMany({
        where: {
          staffMemberId: profile.id,
          staffMember: guideProfileWhere(userId),
          endDate: { gte: today },
        },
        select: { id: true, startDate: true, endDate: true },
        take: 10,
        orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      }),
    ]);
    const obligations = await this.db.staffAssignment.findMany({
      where: { ...ownAssignment, status: { not: 'CANCELLED' } },
      select: {
        id: true,
        status: true,
        dailyRate: true,
        allowance: true,
        payableDays: true,
        payments: {
          where: { status: 'RECORDED', type: { not: 'REIMBURSEMENT' } },
          select: { type: true, status: true, amount: true },
        },
      },
    });
    const balances = obligations.map((row) =>
      compensationBalance(row, row.payments),
    );
    const currentTrip = current
      ? await this.currentTrip(current.tripId, userId, current.id)
      : null;
    return {
      asOf: dateOnly(today),
      profile: {
        ...profile,
        licenseExpiresAt: profile.licenseExpiresAt
          ? dateOnly(profile.licenseExpiresAt)
          : null,
      },
      upcomingAssignments: upcoming.assignments,
      currentTrip,
      pendingAssignedTasks: tasks.map(({ dueDate, ...row }) => ({
        ...row,
        dueDate: dueDate ? dateOnly(dueDate) : null,
      })),
      recentUpdates: updates,
      expenseStatus: expenses.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      operationalAdvances: advances,
      compensation: {
        agreedNpr: sumMoney(balances, (row) => row.agreedNpr).toString(),
        outstandingNpr: sumMoney(
          balances,
          (row) => row.outstandingNpr,
        ).toString(),
        payments: wages.map((row) => ({
          type: row.type,
          count: row._count._all,
          amountNpr: money(row._sum.amount ?? '0').toString(),
        })),
      },
      upcomingUnavailability: unavailability.map(calendarRange),
    };
  }

  private async currentTrip(
    id: string,
    userId: string,
    staffAssignmentId: string,
  ) {
    try {
      const [{ trip }, { itinerarySnapshot }] = await Promise.all([
        this.guideTrips.detail(userId, id),
        this.guideTrips.itinerary(userId, id),
      ]);
      return { ...trip, staffAssignmentId, itinerarySnapshot };
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }
}
