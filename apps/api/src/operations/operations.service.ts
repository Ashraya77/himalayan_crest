import { Inject, Injectable } from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { compensationBalance } from '../finance/services/staff-payments.service.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import {
  AssignmentRole,
  PaymentStatus,
  TripStatus,
} from '../generated/prisma/enums.js';
import { activeAssignments } from '../staff/staff-scheduling.js';
import { GuideTripsService } from '../trips/services/guide-trips.service.js';
import { requireTrip } from '../trips/services/trip-state.js';
import { ChecklistService } from './services/checklist.service.js';
import {
  acceptedGuide,
  operationalTrips,
} from './services/operation-access.js';
import { PermitsService } from './services/permits.service.js';
import { TripReportsService } from './services/trip-reports.service.js';

const snapshot = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
};

@Injectable()
export class OperationsService {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly guideTrips: GuideTripsService,
    private readonly checklist: ChecklistService,
    private readonly permits: PermitsService,
    private readonly reports: TripReportsService,
  ) {}

  overview(tripId: string, userId: string) {
    return this.db.$transaction(async (tx) => {
      const own = await acceptedGuide(tx, tripId, userId, { completed: true });
      const trip = await requireTrip(tx, tripId);
      const active = operationalTrips.includes(trip.status);
      const { trip: details } = await this.guideTrips.detail(
        userId,
        tripId,
        tx,
      );
      const { itinerarySnapshot } = await this.guideTrips.itinerary(
        userId,
        tripId,
        tx,
      );
      const travelers = active
        ? (await this.guideTrips.manifest(userId, tripId, tx)).travelers
        : [];
      const lead = active
        ? await tx.staffAssignment.findFirst({
            where: {
              tripId,
              role: AssignmentRole.LEAD_GUIDE,
              status: { in: activeAssignments },
              staffMember: { isActive: true },
            },
            select: {
              staffMember: { select: { fullName: true, phone: true } },
            },
          })
        : null;
      const showPermits = trip.status !== TripStatus.COMPLETED;
      const permits = showPermits
        ? await this.permits.guidePermits(tx, trip)
        : [];
      const tasks = await this.checklist.guideTasks(tx, tripId, own.id);
      const reports = await this.reports.guideOverviewReports(
        tx,
        tripId,
        userId,
        active,
      );
      const assignment = await tx.staffAssignment.findUniqueOrThrow({
        where: { id: own.id },
        include: { payments: { where: { status: PaymentStatus.RECORDED } } },
      });
      const expenses = await tx.expense.findMany({
        where: { staffAssignmentId: own.id, submittedById: userId },
        take: 5,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: { id: true, status: true, category: true },
      });
      return {
        trip: details,
        staffAssignmentId: own.id,
        itinerarySnapshot,
        travelerManifest: travelers.map(
          ({ fullName, dietaryRequirements, specialRequirements }) => ({
            fullName,
            dietaryRequirements,
            specialRequirements,
          }),
        ),
        emergencyContacts: {
          leadGuide: lead?.staffMember ?? null,
          travelers: travelers
            .filter(
              (row) => row.emergencyContactName && row.emergencyContactPhone,
            )
            .map((row) => ({
              travelerName: row.fullName,
              contactName: row.emergencyContactName,
              phone: row.emergencyContactPhone,
            })),
        },
        tasks,
        permits,
        permitReadiness: showPermits
          ? {
              ready: permits.every((permit) => !permit.issue),
              blockedCount: permits.filter((permit) => permit.issue).length,
            }
          : null,
        ...reports,
        finance: {
          recentExpenses: expenses,
          compensation: compensationBalance(assignment, assignment.payments),
        },
      };
    }, snapshot);
  }

  guideTasks(tripId: string, userId: string) {
    return this.db.$transaction(async (tx) => {
      const own = await acceptedGuide(tx, tripId, userId, { completed: true });
      return { tasks: await this.checklist.guideTasks(tx, tripId, own.id) };
    }, snapshot);
  }

  guidePermits(tripId: string, userId: string) {
    return this.db.$transaction(async (tx) => {
      await acceptedGuide(tx, tripId, userId);
      const trip = await requireTrip(tx, tripId);
      return { permits: await this.permits.guidePermits(tx, trip) };
    }, snapshot);
  }
}
