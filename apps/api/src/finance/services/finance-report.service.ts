import {
  assignmentAgreed,
  assignmentWagesPaid,
  bookingNet,
} from './balance-queries.js';
import { Inject, Injectable } from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import type { reportPeriod } from '../../reports/report-period.js';
import { money, repeatableRead } from './finance-support.js';

type CurrencyTotals = {
  currency: string;
  kind: string;
  amount: Prisma.Decimal;
  npr: Prisma.Decimal;
};
type KindTotals = { kind: string; amount: Prisma.Decimal };

@Injectable()
export class FinanceReportService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  period(range: ReturnType<typeof reportPeriod>) {
    const { from, to } = range.labels;
    const { gte, lt } = range.timestamp;
    return this.db.$transaction(async (tx) => {
      const customerTransactions = await tx.$queryRaw<CurrencyTotals[]>`
        SELECT currency, type AS kind, SUM(amount) AS amount, SUM(ROUND(amount * exchange_rate_to_npr, 2)) AS npr
        FROM payments WHERE status = 'RECORDED' AND transaction_date BETWEEN ${from} AND ${to}
        GROUP BY currency, type ORDER BY currency, type
      `;
      const approvedExpenses = await tx.$queryRaw<CurrencyTotals[]>`
        SELECT currency, IF(trip_id IS NULL, 'GENERAL', 'TRIP') AS kind, SUM(amount) AS amount,
          SUM(ROUND(amount * exchange_rate_to_npr, 2)) AS npr
        FROM expenses WHERE status = 'APPROVED' AND expense_date BETWEEN ${from} AND ${to}
        GROUP BY currency, kind ORDER BY currency, kind
      `;
      const staffPayments = await tx.$queryRaw<KindTotals[]>`
        SELECT type AS kind, SUM(amount) AS amount FROM staff_payments
        WHERE status = 'RECORDED' AND payment_date BETWEEN ${from} AND ${to} GROUP BY type ORDER BY type
      `;
      const [cash] = await tx.$queryRaw<
        { issued: Prisma.Decimal; returned: Prisma.Decimal }[]
      >`
        SELECT (SELECT COALESCE(SUM(amount), 0) FROM trip_advances
          WHERE status <> 'VOIDED' AND issued_at >= ${gte} AND issued_at < ${lt}) AS issued,
          (SELECT COALESCE(SUM(amount), 0) FROM trip_advance_returns
          WHERE status = 'RECORDED' AND returned_at >= ${gte} AND returned_at < ${lt}) AS returned
      `;
      const customerBalances = await tx.$queryRaw<
        { currency: string; amount: Prisma.Decimal }[]
      >`
        SELECT balance.currency, SUM(balance.unpaid) AS amount FROM (
          SELECT b.currency, b.total_amount - ${bookingNet} AS unpaid
          FROM bookings b WHERE b.status <> 'CANCELLED'
        ) balance WHERE balance.unpaid > 0 GROUP BY balance.currency ORDER BY balance.currency
      `;
      const [staff] = await tx.$queryRaw<{ amount: Prisma.Decimal }[]>`
        SELECT COALESCE(SUM(GREATEST(balance.unpaid, 0)), 0) AS amount FROM (
          SELECT ${assignmentAgreed} - ${assignmentWagesPaid} AS unpaid
          FROM staff_assignments a WHERE a.status <> 'CANCELLED'
        ) balance
      `;
      const [advances] = await tx.$queryRaw<
        { amount: Prisma.Decimal; count: bigint }[]
      >`
        SELECT COALESCE(SUM(a.amount - a.returned_amount - COALESCE((
          SELECT SUM(ROUND(e.amount * e.exchange_rate_to_npr, 2)) FROM expenses e
          WHERE e.trip_advance_id = a.id AND e.status = 'APPROVED'
        ), 0)), 0) AS amount, COUNT(*) AS count FROM trip_advances a WHERE a.status = 'OPEN'
      `;
      const pendingExpenseApprovals = await tx.expense.count({
        where: { status: 'PENDING' },
      });
      return {
        period: range.labels,
        customerTransactions: customerTransactions.map(
          ({ currency, kind, amount, npr }) => ({
            currency,
            type: kind,
            amount: amount.toString(),
            npr: npr.toString(),
          }),
        ),
        approvedExpenses: approvedExpenses.map(
          ({ currency, kind, amount, npr }) => ({
            currency,
            scope: kind,
            amount: amount.toString(),
            npr: npr.toString(),
          }),
        ),
        staffPayments: staffPayments.map(({ kind, amount }) => ({
          type: kind,
          amountNpr: amount.toString(),
        })),
        operationalCash: {
          issuedNpr: cash.issued.toString(),
          returnedNpr: cash.returned.toString(),
        },
        outstanding: {
          customerBalances: customerBalances.map((row) => ({
            currency: row.currency,
            outstanding: row.amount.toString(),
          })),
          staffCompensationNpr: money(staff.amount).toString(),
          pendingExpenseApprovals,
          unsettledAdvanceCount: Number(advances.count),
          unsettledAdvanceBalanceNpr: advances.amount.toString(),
        },
      };
    }, repeatableRead);
  }
}
