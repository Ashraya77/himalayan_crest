import {
  assignmentAgreed,
  assignmentWagesPaid,
  bookingNet,
} from './balance-queries.js';
import { Inject, Injectable } from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { checkDateRange } from '../../common/validation/reservation.dto.js';
import {
  Prisma,
  PrismaClient,
  type Payment,
} from '../../generated/prisma/client.js';
import {
  AssignmentStatus,
  BookingStatus,
  ExpenseStatus,
  PaymentStatus,
  PaymentType,
  TripAdvanceStatus,
} from '../../generated/prisma/enums.js';
import { requireTrip } from '../../trips/services/trip-state.js';
import type { ExpenseListInput, PageInput } from '../dto/finance.dto.js';
import {
  money,
  nprValue,
  repeatableRead,
  sumMoney,
} from './finance-support.js';
import { paymentBalance } from './payments.service.js';
import { compensationBalance } from './staff-payments.service.js';

const ledger = { where: { status: PaymentStatus.RECORDED } };
const approved = { status: ExpenseStatus.APPROVED };
const unpaidBookings = Prisma.sql`FROM bookings b
  WHERE b.status <> 'CANCELLED' AND b.total_amount > ${bookingNet}`;
const unpaidStaff = Prisma.sql`FROM staff_assignments a
  WHERE a.status <> 'CANCELLED' AND ${assignmentAgreed} > ${assignmentWagesPaid}`;

function settledAgreementNpr(payments: Payment[]) {
  const refundedByReceipt = new Map<string, ReturnType<typeof money>>();
  for (const payment of payments) {
    if (!payment.originalPaymentId) continue;
    const prior = refundedByReceipt.get(payment.originalPaymentId) ?? money();
    refundedByReceipt.set(
      payment.originalPaymentId,
      prior.plus(payment.amount.toString()),
    );
  }
  return sumMoney(
    payments.filter((payment) => payment.type === PaymentType.RECEIPT),
    (receipt) =>
      nprValue({
        amount: money(receipt.amount).minus(
          refundedByReceipt.get(receipt.id) ?? money(),
        ),
        exchangeRateToNpr: receipt.exchangeRateToNpr,
      }),
  );
}

@Injectable()
export class FinanceSummariesService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  trip(tripId: string) {
    return this.db.$transaction(async (tx) => {
      const trip = await requireTrip(tx, tripId);
      const bookings = await tx.booking.findMany({
        where: { tripId },
        include: { payments: ledger },
      });
      const groups = new Map<string, ReturnType<typeof this.bookingTotals>>();
      let agreedRevenueNpr = money();
      let canEstimate = true;
      let cashReceivedNpr = money();
      let refundsNpr = money();
      for (const booking of bookings) {
        const balance = paymentBalance(booking, booking.payments);
        const active = booking.status !== BookingStatus.CANCELLED;
        const totals = groups.get(booking.currency) ?? this.bookingTotals();
        if (active) {
          totals.agreedRevenue = totals.agreedRevenue.plus(
            balance.agreedAmount,
          );
          totals.outstanding = totals.outstanding.plus(
            balance.outstandingBalance,
          );
          if (
            booking.currency === 'NPR' ||
            money(balance.agreedAmount).isZero()
          ) {
            agreedRevenueNpr = agreedRevenueNpr.plus(balance.agreedAmount);
          } else if (money(balance.outstandingBalance).isZero()) {
            agreedRevenueNpr = agreedRevenueNpr.plus(
              settledAgreementNpr(booking.payments),
            );
          } else {
            canEstimate = false;
          }
        }
        totals.received = totals.received.plus(balance.totalReceived);
        totals.refunded = totals.refunded.plus(balance.totalRefunded);
        groups.set(booking.currency, totals);
        cashReceivedNpr = cashReceivedNpr.plus(balance.receivedNpr);
        refundsNpr = refundsNpr.plus(balance.refundedNpr);
      }
      const assignments = await tx.staffAssignment.findMany({
        where: { tripId },
        include: { payments: ledger },
      });
      let agreedStaffCompensationNpr = money();
      let compensationPaidNpr = money();
      let outstandingCompensationNpr = money();
      let cancelledAssignmentWagesNpr = money();
      let reimbursementsPaidNpr = money();
      for (const assignment of assignments) {
        const balance = compensationBalance(assignment, assignment.payments);
        if (assignment.status === AssignmentStatus.CANCELLED)
          cancelledAssignmentWagesNpr = cancelledAssignmentWagesNpr.plus(
            balance.paidNpr,
          );
        else
          agreedStaffCompensationNpr = agreedStaffCompensationNpr.plus(
            balance.agreedNpr,
          );
        compensationPaidNpr = compensationPaidNpr.plus(balance.paidNpr);
        outstandingCompensationNpr = outstandingCompensationNpr.plus(
          balance.outstandingNpr,
        );
        reimbursementsPaidNpr = reimbursementsPaidNpr.plus(
          balance.reimbursedNpr,
        );
      }
      const expenses = await tx.expense.findMany({
        where: { tripId, ...approved },
      });
      const approvedOperationalExpensesNpr = sumMoney(expenses, nprValue);
      const advances = await tx.tripAdvance.findMany({
        where: { tripId, status: { not: TripAdvanceStatus.VOIDED } },
      });
      const open = advances.filter(
        (row) => row.status === TripAdvanceStatus.OPEN,
      );
      const openIds = new Set(open.map((row) => row.id));
      const unsettledAdvanceBalanceNpr = sumMoney(open, (row) => row.amount)
        .minus(sumMoney(open, (row) => row.returnedAmount))
        .minus(
          sumMoney(
            expenses.filter(
              (row) => row.tripAdvanceId && openIds.has(row.tripAdvanceId),
            ),
            nprValue,
          ),
        );
      const estimated = agreedRevenueNpr
        .minus(agreedStaffCompensationNpr)
        .minus(cancelledAssignmentWagesNpr)
        .minus(approvedOperationalExpensesNpr);
      return {
        tripId,
        tripStatus: trip.status,
        bookingTotalsByCurrency: [...groups.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([currency, totals]) => ({
            currency,
            agreedRevenue: totals.agreedRevenue.toString(),
            received: totals.received.toString(),
            refunds: totals.refunded.toString(),
            netReceived: totals.received.minus(totals.refunded).toString(),
            outstanding: totals.outstanding.toString(),
          })),
        cashReceivedNpr: cashReceivedNpr.toString(),
        refundsNpr: refundsNpr.toString(),
        netCashReceivedNpr: cashReceivedNpr.minus(refundsNpr).toString(),
        agreedStaffCompensationNpr: agreedStaffCompensationNpr.toString(),
        compensationPaidNpr: compensationPaidNpr.toString(),
        outstandingCompensationNpr: outstandingCompensationNpr.toString(),
        cancelledAssignmentWagesNpr: cancelledAssignmentWagesNpr.toString(),
        reimbursementsPaidNpr: reimbursementsPaidNpr.toString(),
        approvedOperationalExpensesNpr:
          approvedOperationalExpensesNpr.toString(),
        operationalAdvancesIssuedNpr: sumMoney(
          advances,
          (row) => row.amount,
        ).toString(),
        unsettledAdvanceCount: open.length,
        unsettledAdvanceBalanceNpr: unsettledAdvanceBalanceNpr.toString(),
        estimatedAgreedRevenueNpr: canEstimate
          ? agreedRevenueNpr.toString()
          : null,
        estimatedGrossProfitNpr: canEstimate
          ? estimated
              .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
              .toString()
          : null,
        profitUnavailableReason: canEstimate
          ? null
          : 'A foreign-currency agreement has an unconverted balance.',
      };
    }, repeatableRead);
  }

  outstandingCustomers({ offset, limit }: PageInput) {
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT b.id ${unpaidBookings} ORDER BY b.start_date, b.id LIMIT ${limit} OFFSET ${offset}
      `;
      const [{ total }] = await tx.$queryRaw<
        { total: bigint }[]
      >`SELECT COUNT(*) AS total ${unpaidBookings}`;
      const bookings = await tx.booking.findMany({
        where: { id: { in: rows.map(({ id }) => id) } },
        include: { payments: ledger },
        orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      });
      return {
        bookings: bookings.map((row) => ({
          bookingId: row.id,
          bookingReference: row.bookingReference,
          ...paymentBalance(row, row.payments),
        })),
        total: Number(total),
        offset,
        limit,
      };
    }, repeatableRead);
  }

  staffObligations({ offset, limit }: PageInput) {
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT a.id ${unpaidStaff} ORDER BY a.start_date, a.id LIMIT ${limit} OFFSET ${offset}
      `;
      const [{ total }] = await tx.$queryRaw<
        { total: bigint }[]
      >`SELECT COUNT(*) AS total ${unpaidStaff}`;
      const assignments = await tx.staffAssignment.findMany({
        where: { id: { in: rows.map(({ id }) => id) } },
        include: { payments: ledger },
        orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      });
      return {
        assignments: assignments.map((row) => ({
          staffAssignmentId: row.id,
          tripId: row.tripId,
          staffMemberId: row.staffMemberId,
          ...compensationBalance(row, row.payments),
        })),
        total: Number(total),
        offset,
        limit,
      };
    }, repeatableRead);
  }

  generalExpenses({
    from,
    to,
    category,
  }: Pick<ExpenseListInput, 'from' | 'to' | 'category'>) {
    checkDateRange(from, to);
    return this.db.$transaction(async (tx) => {
      const where: Prisma.ExpenseWhereInput = {
        tripId: null,
        ...approved,
        category,
        expenseDate: from || to ? { gte: from, lte: to } : undefined,
      };
      const totals = await tx.expense.groupBy({
        by: ['currency'],
        where,
        _sum: { amount: true },
        orderBy: { currency: 'asc' },
      });
      // Match the same per-entry rounding used for approval and reimbursement.
      const [converted] = await tx.$queryRaw<{ amount: Prisma.Decimal }[]>`
        SELECT COALESCE(SUM(ROUND(amount * exchange_rate_to_npr, 2)), 0) AS amount
        FROM expenses
        WHERE trip_id IS NULL AND status = 'APPROVED'
        ${category ? Prisma.sql`AND category = ${category}` : Prisma.empty}
        ${from ? Prisma.sql`AND expense_date >= ${from}` : Prisma.empty}
        ${to ? Prisma.sql`AND expense_date <= ${to}` : Prisma.empty}
      `;
      return {
        totalsByCurrency: totals.map((row) => ({
          currency: row.currency,
          amount: row._sum.amount?.toString() ?? '0',
        })),
        totalApprovedNpr: converted.amount.toString(),
      };
    }, repeatableRead);
  }

  private bookingTotals() {
    return {
      agreedRevenue: money(),
      received: money(),
      refunded: money(),
      outstanding: money(),
    };
  }
}
