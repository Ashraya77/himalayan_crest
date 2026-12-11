import { Inject, Injectable } from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { dateOnly } from '../common/validation/reservation.dto.js';
import { FinanceReportService } from '../finance/services/finance-report.service.js';
import { FinanceSummariesService } from '../finance/services/finance-summaries.service.js';
import { compensationBalance } from '../finance/services/staff-payments.service.js';
import { money, repeatableRead } from '../finance/services/finance-support.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';
import {
  activeAssignments,
  dateOverlap,
  guideTypes,
} from '../staff/staff-scheduling.js';
import { calendarRange } from '../trips/services/trip-state.js';
import { TripsService } from '../trips/trips.service.js';
import {
  dayMs,
  localToday,
  reportPeriod,
  type ReportQuery,
} from './report-period.js';

const departureFields = {
  id: true,
  reference: true,
  title: true,
  startDate: true,
  endDate: true,
  status: true,
} satisfies Prisma.TripSelect;
const guideType = { in: guideTypes };
const unavailability = (date: Date) => dateOverlap(date, date);

@Injectable()
export class AdminReportsService {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly finance: FinanceReportService,
    private readonly finances: FinanceSummariesService,
    private readonly trips: TripsService,
  ) {}

  async dashboard(query: ReportQuery) {
    const [sales, operations, workforce, finance] = await Promise.all([
      this.sales(query),
      this.operations(query),
      this.workforceSummary(),
      this.finance.period(reportPeriod(query)),
    ]);
    const profitability = await this.mapTrips(
      operations.departures
        .filter((trip) => trip.status !== 'CANCELLED')
        .slice(0, 3),
      (id) => this.profitability(id),
    );
    return {
      sales,
      operations,
      workforce,
      finance: { ...finance, tripProfitabilityPreview: profitability },
    };
  }

  financial(query: ReportQuery) {
    return this.finance.period(reportPeriod(query));
  }

  async profitability(id: string) {
    const report = await this.finances.trip(id);
    const revenue =
      report.estimatedAgreedRevenueNpr === null
        ? null
        : money(report.estimatedAgreedRevenueNpr);
    return {
      ...report,
      grossMarginPercent:
        !revenue || !revenue.gt(0) || report.estimatedGrossProfitNpr === null
          ? null
          : money(report.estimatedGrossProfitNpr)
              .times('100')
              .div(revenue)
              .toDecimalPlaces(2)
              .toString(),
    };
  }

  sales(query: ReportQuery) {
    const { labels, timestamp } = reportPeriod(query);
    const now = new Date();
    const followUps = { gte: now, lt: new Date(now.valueOf() + 7 * dayMs) };
    return this.db.$transaction(async (tx) => {
      const inquiries = await tx.inquiry.groupBy({
        by: ['status'],
        where: { createdAt: timestamp },
        _count: { _all: true },
      });
      const bookings = await tx.booking.groupBy({
        by: ['status'],
        where: { createdAt: timestamp },
        _count: { _all: true },
      });
      const acquisition = await tx.inquiry.groupBy({
        by: ['source'],
        where: { createdAt: timestamp },
        _count: { _all: true },
      });
      const popular = await tx.booking.groupBy({
        by: ['packageId'],
        where: { createdAt: timestamp, status: { not: 'CANCELLED' } },
        _count: { _all: true },
        orderBy: [{ _count: { packageId: 'desc' } }, { packageId: 'asc' }],
        take: 10,
      });
      const packages = await tx.trekPackage.findMany({
        where: { id: { in: popular.map((row) => row.packageId) } },
        select: { id: true, title: true, slug: true },
      });
      const names = new Map(packages.map((row) => [row.id, row]));
      const trends = await tx.$queryRaw<
        { day: string; inquiries: bigint; bookings: bigint }[]
      >`
        SELECT day, SUM(inquiries) AS inquiries, SUM(bookings) AS bookings FROM (
          SELECT DATE_FORMAT(CONVERT_TZ(created_at, '+00:00', '+05:45'), '%Y-%m-%d') AS day, COUNT(*) AS inquiries, 0 AS bookings
          FROM inquiries WHERE created_at >= ${timestamp.gte} AND created_at < ${timestamp.lt} GROUP BY day
          UNION ALL
          SELECT DATE_FORMAT(CONVERT_TZ(created_at, '+00:00', '+05:45'), '%Y-%m-%d'), 0, COUNT(*)
          FROM bookings WHERE created_at >= ${timestamp.gte} AND created_at < ${timestamp.lt} GROUP BY 1
        ) daily GROUP BY day ORDER BY day
      `;
      const pending = await tx.inquiry.count({
        where: { status: { in: ['NEW', 'CONTACTED', 'NEGOTIATING'] } },
      });
      const upcomingFollowUps = await tx.inquiry.findMany({
        where: {
          nextFollowUpAt: followUps,
          status: { in: ['NEW', 'CONTACTED', 'NEGOTIATING'] },
        },
        select: {
          id: true,
          packageId: true,
          nextFollowUpAt: true,
          status: true,
        },
        orderBy: [{ nextFollowUpAt: 'asc' }, { id: 'asc' }],
        take: query.limit,
      });
      const recentReservations = await tx.booking.findMany({
        where: { createdAt: timestamp },
        select: {
          id: true,
          bookingReference: true,
          packageTitleSnapshot: true,
          groupSize: true,
          status: true,
          createdAt: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: query.limit,
      });
      const volume = inquiries.reduce((sum, row) => sum + row._count._all, 0);
      const converted =
        inquiries.find((row) => row.status === 'CONVERTED')?._count._all ?? 0;
      return {
        period: labels,
        inquiryVolume: volume,
        newInquiries:
          inquiries.find((row) => row.status === 'NEW')?._count._all ?? 0,
        pendingInquiries: pending,
        convertedInquiries: converted,
        inquiryConversionPercent: volume
          ? money(String(converted))
              .times('100')
              .div(volume)
              .toDecimalPlaces(2)
              .toString()
          : null,
        bookingVolume: bookings.reduce((sum, row) => sum + row._count._all, 0),
        bookingsByStatus: bookings.map((row) => ({
          status: row.status,
          count: row._count._all,
        })),
        confirmedBookings:
          bookings.find((row) => row.status === 'CONFIRMED')?._count._all ?? 0,
        pendingBookings:
          bookings.find((row) => row.status === 'PENDING')?._count._all ?? 0,
        cancelledBookings:
          bookings.find((row) => row.status === 'CANCELLED')?._count._all ?? 0,
        acquisitionSources: acquisition.map((row) => ({
          source: row.source,
          count: row._count._all,
        })),
        popularPackages: popular.map((row) => ({
          package: names.get(row.packageId),
          bookings: row._count._all,
        })),
        trends: trends.map(({ day, inquiries, bookings }) => ({
          day,
          inquiries: Number(inquiries),
          bookings: Number(bookings),
        })),
        upcomingFollowUps,
        recentReservations,
      };
    }, repeatableRead);
  }

  async operations(query: ReportQuery) {
    const range = reportPeriod(query, true);
    const today = localToday();
    const departuresWhere: Prisma.TripWhereInput = {
      startDate: range.calendar,
      status: { in: ['PLANNED', 'CONFIRMED'] },
    };
    const [
      departures,
      departureTotal,
      activeTrips,
      completedTrips,
      pendingPermits,
      unresolvedIncidents,
    ] = await this.db.$transaction(
      [
        this.db.trip.findMany({
          where: departuresWhere,
          select: departureFields,
          orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
          skip: query.offset,
          take: query.limit,
        }),
        this.db.trip.count({ where: departuresWhere }),
        this.db.trip.count({ where: { status: 'IN_PROGRESS' } }),
        this.db.trip.count({ where: { completedAt: range.timestamp } }),
        this.db.permit.count({
          where: {
            trip: { status: { in: ['PLANNED', 'CONFIRMED', 'IN_PROGRESS'] } },
            OR: [
              {
                status: {
                  in: ['REQUIRED', 'PROCESSING', 'CANCELLED', 'EXPIRED'],
                },
              },
              { status: 'ISSUED', validUntil: { lt: today } },
            ],
          },
        }),
        this.db.tripIncident.count({ where: { status: 'OPEN' } }),
      ],
      repeatableRead,
    );
    const assessments = await this.mapTrips(departures, async (id) => {
      const readiness = await this.trips.departureReadiness(id, false);
      return {
        tripId: id,
        ready: readiness.ready,
        lifecycle: readiness.lifecycleIssues.length,
        requiredTasks: readiness.incompleteRequiredTasks.length,
        permits: readiness.permitIssues.length,
        travelers: readiness.travelerIssues.length,
        roster: readiness.staffIssues.length,
        bookings: readiness.bookingIssues.length,
        itinerary: readiness.itineraryIssues.length,
      };
    });
    return {
      period: range.labels,
      departures: departures.map(calendarRange),
      departureTotal,
      offset: query.offset,
      limit: query.limit,
      upcomingDepartures: await this.db.trip.count({
        where: {
          status: { in: ['PLANNED', 'CONFIRMED'] },
          startDate: { gte: today, lte: range.calendar.lte },
        },
      }),
      activeTrips,
      completedTrips,
      pendingPermits,
      unresolvedIncidents,
      readiness: assessments,
      tripsRequiringAttention: assessments
        .filter((row) => !row.ready)
        .map((row) => row.tripId),
      incompleteDepartureReadinessOnPage: assessments.filter(
        (row) => !row.ready,
      ).length,
    };
  }

  async workforceSummary() {
    const today = localToday();
    const inThirtyDays = new Date(today.valueOf() + 30 * dayMs);
    const active = { isActive: true, type: guideType };
    const busy: Prisma.StaffAssignmentWhereInput = {
      status: { in: activeAssignments },
      ...unavailability(today),
    };
    const [
      activeGuides,
      availableGuides,
      currentlyAssignedGuides,
      upcomingGuideAssignments,
      upcomingLicenseExpirations,
    ] = await this.db.$transaction(
      [
        this.db.staffMember.count({ where: active }),
        this.db.staffMember.count({
          where: {
            ...active,
            availability: { none: unavailability(today) },
            assignments: { none: busy },
            licenseNumber: { not: null },
            licenseExpiresAt: { gte: today },
          },
        }),
        this.db.staffMember.count({
          where: { ...active, assignments: { some: busy } },
        }),
        this.db.staffAssignment.count({
          where: {
            staffMember: active,
            status: { in: activeAssignments },
            startDate: { gt: today, lte: inThirtyDays },
          },
        }),
        this.db.staffMember.findMany({
          where: {
            ...active,
            licenseExpiresAt: { gte: today, lte: inThirtyDays },
          },
          take: 20,
          orderBy: [{ licenseExpiresAt: 'asc' }, { id: 'asc' }],
          select: { id: true, fullName: true, licenseExpiresAt: true },
        }),
      ],
      repeatableRead,
    );
    return {
      asOf: dateOnly(today),
      activeGuides,
      availableGuides,
      currentlyAssignedGuides,
      upcomingGuideAssignments,
      upcomingLicenseExpirations: upcomingLicenseExpirations.map((row) => ({
        ...row,
        licenseExpiresAt:
          row.licenseExpiresAt && dateOnly(row.licenseExpiresAt),
      })),
    };
  }

  async workforce(query: ReportQuery) {
    const range = reportPeriod(query);
    const window = dateOverlap(range.calendar.gte, range.calendar.lte);
    const where = { type: guideType };
    const [staff, total, overall] = await Promise.all([
      this.db.staffMember.findMany({
        where,
        skip: query.offset,
        take: query.limit,
        orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          fullName: true,
          type: true,
          isActive: true,
          licenseExpiresAt: true,
          availability: {
            where: window,
            select: { startDate: true, endDate: true },
            orderBy: { startDate: 'asc' },
          },
          assignments: {
            where: window,
            orderBy: { startDate: 'asc' },
            include: {
              payments: {
                where: { status: 'RECORDED' },
                select: { status: true, type: true, amount: true },
              },
            },
          },
        },
      }),
      this.db.staffMember.count({ where }),
      this.workforceSummary(),
    ]);
    const days =
      (range.calendar.lte.valueOf() - range.calendar.gte.valueOf()) / dayMs + 1;
    return {
      period: range.labels,
      overall,
      total,
      offset: query.offset,
      limit: query.limit,
      staff: staff.map((row) => {
        const scheduledDates = new Set<number>();
        for (const assignment of row.assignments.filter(
          ({ status }) => status !== 'CANCELLED',
        )) {
          for (
            let day = Math.max(
              assignment.startDate.valueOf(),
              range.calendar.gte.valueOf(),
            );
            day <=
            Math.min(
              assignment.endDate.valueOf(),
              range.calendar.lte.valueOf(),
            );
            day += dayMs
          )
            scheduledDates.add(day);
        }
        return {
          id: row.id,
          fullName: row.fullName,
          type: row.type,
          isActive: row.isActive,
          licenseExpiresAt: row.licenseExpiresAt
            ? dateOnly(row.licenseExpiresAt)
            : null,
          assignedDays: scheduledDates.size,
          periodDays: days,
          utilizationPercent: money(String(scheduledDates.size))
            .times('100')
            .div(days)
            .toDecimalPlaces(2)
            .toString(),
          unavailable: row.availability.map(calendarRange),
          assignments: row.assignments.map((assignment) => ({
            id: assignment.id,
            tripId: assignment.tripId,
            role: assignment.role,
            status: assignment.status,
            startDate: dateOnly(assignment.startDate),
            endDate: dateOnly(assignment.endDate),
            compensation: compensationBalance(assignment, assignment.payments),
          })),
        };
      }),
    };
  }

  async mapTrips<T>(
    trips: { id: string }[],
    project: (id: string) => Promise<T>,
  ) {
    const results: T[] = [];
    for (let index = 0; index < trips.length; index += 4) {
      results.push(
        ...(await Promise.all(
          trips.slice(index, index + 4).map(({ id }) => project(id)),
        )),
      );
    }
    return results;
  }
}
