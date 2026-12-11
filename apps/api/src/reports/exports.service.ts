import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { dateOnly } from '../common/validation/reservation.dto.js';
import { money } from '../finance/services/finance-support.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { AdminReportsService } from './admin-reports.service.js';
import { csvFile, type Cell } from './csv.js';
import { reportPeriod, reportQuery } from './report-period.js';

export const exportType = z.enum([
  'bookings',
  'payments',
  'expenses',
  'staff-payments',
  'trip-profitability',
  'staff-assignments',
]);
export const exportQuery = reportQuery.pick({ from: true, to: true }).extend({
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});

@Injectable()
export class ExportsService {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly reports: AdminReportsService,
  ) {}

  async export(
    kind: z.infer<typeof exportType>,
    query: z.infer<typeof exportQuery>,
  ) {
    const { calendar, timestamp } = reportPeriod(query);
    const max = kind === 'trip-profitability' ? 25 : 1000;
    const limit = Math.min(query.limit ?? max, max);
    const take = limit + 1;
    const file = (columns: string[], rows: Cell[][]) => {
      if (rows.length > limit)
        throw new ConflictException(
          'Export exceeds its row limit. Narrow the date range.',
        );
      return csvFile(kind, columns, rows);
    };
    switch (kind) {
      case 'bookings': {
        const rows = await this.db.booking.findMany({
          where: { createdAt: timestamp },
          take,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            bookingReference: true,
            packageTitleSnapshot: true,
            startDate: true,
            endDate: true,
            groupSize: true,
            totalAmount: true,
            currency: true,
            status: true,
            createdAt: true,
          },
        });
        return file(
          [
            'reference',
            'package',
            'start_date',
            'end_date',
            'group_size',
            'agreed_amount',
            'currency',
            'status',
            'created_at',
          ],
          rows.map((row) => [
            row.bookingReference,
            row.packageTitleSnapshot,
            dateOnly(row.startDate),
            dateOnly(row.endDate),
            row.groupSize,
            row.totalAmount,
            row.currency,
            row.status,
            row.createdAt,
          ]),
        );
      }
      case 'payments': {
        const rows = await this.db.payment.findMany({
          where: { transactionDate: calendar },
          take,
          orderBy: [{ transactionDate: 'asc' }, { id: 'asc' }],
          select: {
            reference: true,
            type: true,
            amount: true,
            currency: true,
            exchangeRateToNpr: true,
            transactionDate: true,
            status: true,
            booking: { select: { bookingReference: true } },
          },
        });
        return file(
          [
            'reference',
            'booking_reference',
            'type',
            'amount',
            'currency',
            'exchange_rate_to_npr',
            'transaction_date',
            'status',
          ],
          rows.map((row) => [
            row.reference,
            row.booking.bookingReference,
            row.type,
            row.amount,
            row.currency,
            row.exchangeRateToNpr,
            dateOnly(row.transactionDate),
            row.status,
          ]),
        );
      }
      case 'expenses': {
        const rows = await this.db.expense.findMany({
          where: { expenseDate: calendar },
          take,
          orderBy: [{ expenseDate: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            tripId: true,
            category: true,
            fundingSource: true,
            amount: true,
            currency: true,
            exchangeRateToNpr: true,
            expenseDate: true,
            status: true,
          },
        });
        return file(
          [
            'expense_id',
            'trip_id',
            'category',
            'funding_source',
            'amount',
            'currency',
            'exchange_rate_to_npr',
            'expense_date',
            'status',
          ],
          rows.map((row) => [
            row.id,
            row.tripId,
            row.category,
            row.fundingSource,
            row.amount,
            row.currency,
            row.exchangeRateToNpr,
            dateOnly(row.expenseDate),
            row.status,
          ]),
        );
      }
      case 'staff-payments': {
        const rows = await this.db.staffPayment.findMany({
          where: { paymentDate: calendar },
          take,
          orderBy: [{ paymentDate: 'asc' }, { id: 'asc' }],
          select: {
            reference: true,
            staffAssignmentId: true,
            type: true,
            amount: true,
            paymentDate: true,
            status: true,
          },
        });
        return file(
          [
            'reference',
            'assignment_id',
            'type',
            'amount',
            'currency',
            'payment_date',
            'status',
          ],
          rows.map((row) => [
            row.reference,
            row.staffAssignmentId,
            row.type,
            row.amount,
            'NPR',
            dateOnly(row.paymentDate),
            row.status,
          ]),
        );
      }
      case 'staff-assignments': {
        const rows = await this.db.staffAssignment.findMany({
          where: { startDate: calendar },
          take,
          orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            tripId: true,
            staffMemberId: true,
            role: true,
            status: true,
            startDate: true,
            endDate: true,
            dailyRate: true,
            payableDays: true,
            allowance: true,
          },
        });
        return file(
          [
            'assignment_id',
            'trip_id',
            'staff_id',
            'role',
            'status',
            'start_date',
            'end_date',
            'daily_rate_npr',
            'payable_days',
            'allowance_npr',
          ],
          rows.map((row) => [
            row.id,
            row.tripId,
            row.staffMemberId,
            row.role,
            row.status,
            dateOnly(row.startDate),
            dateOnly(row.endDate),
            row.dailyRate,
            row.payableDays,
            row.allowance,
          ]),
        );
      }
      case 'trip-profitability': {
        const trips = await this.db.trip.findMany({
          where: { startDate: calendar },
          select: { id: true },
          take,
          orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
        });
        if (trips.length > limit)
          throw new ConflictException(
            'Export exceeds its row limit. Narrow the date range.',
          );
        const reports = await this.reports.mapTrips(trips, (id) =>
          this.reports.profitability(id),
        );
        return file(
          [
            'trip_id',
            'status',
            'agreed_revenue_by_currency',
            'agreed_staff_npr',
            'approved_expenses_npr',
            'estimated_gross_profit_npr',
            'gross_margin_percent',
            'outstanding_staff_npr',
          ],
          reports.map((row) => [
            row.tripId,
            row.tripStatus,
            row.bookingTotalsByCurrency
              .map((item) => item.currency + ' ' + item.agreedRevenue)
              .join(' | '),
            money(row.agreedStaffCompensationNpr),
            money(row.approvedOperationalExpensesNpr),
            row.estimatedGrossProfitNpr === null
              ? null
              : money(row.estimatedGrossProfitNpr),
            row.grossMarginPercent === null
              ? null
              : money(row.grossMarginPercent),
            money(row.outstandingCompensationNpr),
          ]),
        );
      }
    }
  }
}
