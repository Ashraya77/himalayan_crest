import { auditResult } from '../../audit/business-audit.js';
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
  type Expense,
  type Prisma,
  type Trip,
} from '../../generated/prisma/client.js';
import {
  AssignmentStatus,
  ExpenseFundingSource,
  ExpenseStatus,
  PaymentStatus,
  TripAdvanceStatus,
  TripStatus,
} from '../../generated/prisma/enums.js';
import {
  guideProfileWhere,
  lockStaffRow,
} from '../../staff/staff-scheduling.js';
import { lockTrip } from '../../trips/services/trip-state.js';
import type {
  EditExpenseInput,
  ExpenseInput,
  ExpenseListInput,
} from '../dto/finance.dto.js';
import { advanceBalance } from './advances.service.js';
import {
  exchangeRate,
  financeWrite,
  nprValue,
  ownsAssignment,
  replay,
  repeatableRead,
  requestFingerprint,
  requirePastOrToday,
  transactionView,
  voidFields,
} from './finance-support.js';

const cash = ExpenseFundingSource.TRIP_ADVANCE;

function expenseView(row: Expense, guide: boolean) {
  if (!guide)
    return { ...transactionView(row), expenseDate: dateOnly(row.expenseDate) };
  const {
    id,
    tripId,
    staffAssignmentId,
    tripAdvanceId,
    category,
    description,
    amount,
    currency,
    exchangeRateToNpr,
    expenseDate,
    receiptReference,
    fundingSource,
    status,
    reviewedAt,
    rejectionReason,
    voidReason,
    notes,
    createdAt,
    updatedAt,
  } = row;
  return {
    id,
    tripId,
    staffAssignmentId,
    tripAdvanceId,
    category,
    description,
    amount,
    currency,
    exchangeRateToNpr,
    expenseDate: dateOnly(expenseDate),
    receiptReference,
    fundingSource,
    status,
    reviewedAt,
    rejectionReason,
    voidReason,
    notes,
    createdAt,
    updatedAt,
  };
}

@Injectable()
export class ExpensesService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  create(actor: string, input: ExpenseInput, guide = false) {
    const hash = requestFingerprint(actor, input.tripId ?? null, input);
    return financeWrite(this.db, async (tx) => {
      // Ownership remains required even when the guide is replaying a prior submission.
      if (
        guide &&
        (!input.staffAssignmentId ||
          !(await ownsAssignment(tx, input.staffAssignmentId, actor)))
      )
        throw new NotFoundException('Staff assignment not found.');
      const trip = input.tripId ? await lockTrip(tx, input.tripId) : null;
      const existing = replay(
        await tx.expense.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        }),
        hash,
      );
      if (existing) return { expense: expenseView(existing, guide) };
      await this.validateContext(tx, trip, input, guide ? actor : undefined);
      const rate = exchangeRate(input.currency, input.exchangeRateToNpr);
      this.requirePositiveNpr(input.amount, rate);
      return {
        expense: expenseView(
          await auditResult(
            tx,
            'EXPENSE_SUBMITTED',
            'expense',
            await tx.expense.create({
              data: {
                ...input,
                submittedById: actor,
                exchangeRateToNpr: rate,
                requestHash: hash,
              },
            }),
          ),
          guide,
        ),
      };
    });
  }

  list(query: ExpenseListInput, userId?: string) {
    const {
      tripId,
      staffAssignmentId,
      status,
      scope,
      category,
      from,
      to,
      limit,
      offset,
    } = query;
    checkDateRange(from, to);
    const where: Prisma.ExpenseWhereInput = {
      tripId,
      staffAssignmentId,
      status,
      category,
      expenseDate: from || to ? { gte: from, lte: to } : undefined,
      AND:
        scope === 'general'
          ? [{ tripId: null }]
          : scope === 'trip'
            ? [{ tripId: { not: null } }]
            : undefined,
      ...this.ownership(userId),
    };
    return this.db.$transaction(async (tx) => {
      const expenses = await tx.expense.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ expenseDate: 'desc' }, { id: 'asc' }],
      });
      const total = await tx.expense.count({ where });
      return {
        expenses: expenses.map((row) => expenseView(row, Boolean(userId))),
        total,
        offset,
        limit,
      };
    }, repeatableRead);
  }

  async get(id: string, userId?: string) {
    return {
      expense: expenseView(
        await this.requireExpense(this.db, id, userId),
        Boolean(userId),
      ),
    };
  }

  updateOwn(id: string, actor: string, input: EditExpenseInput) {
    return financeWrite(this.db, async (tx) => {
      const { expense, trip } = await this.lockExpense(tx, id, actor);
      this.requirePending(expense);
      const currency = input.currency ?? expense.currency;
      const rate = exchangeRate(
        currency,
        input.exchangeRateToNpr ??
          (currency === expense.currency
            ? expense.exchangeRateToNpr.toString()
            : undefined),
      );
      this.requirePositiveNpr(input.amount ?? expense.amount.toString(), rate);
      await this.validateContext(
        tx,
        trip,
        {
          ...expense,
          expenseDate: input.expenseDate ?? expense.expenseDate,
        },
        actor,
      );
      return {
        expense: expenseView(
          await tx.expense.update({
            where: { id },
            data: { ...input, currency, exchangeRateToNpr: rate },
          }),
          true,
        ),
      };
    });
  }

  decide(
    id: string,
    actor: string,
    action: 'approve' | 'reject' | 'void' | 'withdraw',
    reason?: string,
  ) {
    return financeWrite(this.db, async (tx) => {
      const guide = action === 'withdraw';
      const { expense } = await this.lockExpense(
        tx,
        id,
        guide ? actor : undefined,
      );
      let data: Prisma.ExpenseUncheckedUpdateInput;
      if (action === 'approve' || action === 'reject') {
        this.requirePending(expense);
        if (action === 'approve' && expense.tripAdvanceId) {
          const advance = await tx.tripAdvance.findUniqueOrThrow({
            where: { id: expense.tripAdvanceId },
          });
          if (
            advance.status !== TripAdvanceStatus.OPEN ||
            nprValue(expense).gt(
              (await advanceBalance(tx, advance)).outstandingNpr,
            )
          )
            throw new ConflictException(
              'This expense exceeds the balance of an open advance.',
            );
        }
        data = {
          status:
            action === 'approve'
              ? ExpenseStatus.APPROVED
              : ExpenseStatus.REJECTED,
          reviewedById: actor,
          reviewedAt: new Date(),
          rejectionReason: reason,
        };
      } else {
        if (guide) {
          this.requirePending(expense);
        } else if (expense.status !== ExpenseStatus.APPROVED) {
          throw new ConflictException('Only approved expenses can be voided.');
        }
        if (
          !guide &&
          ((await tx.staffPayment.count({
            where: { expenseId: id, status: PaymentStatus.RECORDED },
          })) ||
            (expense.tripAdvanceId &&
              (await tx.tripAdvance.count({
                where: {
                  id: expense.tripAdvanceId,
                  status: TripAdvanceStatus.SETTLED,
                },
              }))))
        )
          throw new ConflictException(
            'An active reimbursement or settled advance prevents voiding this expense.',
          );
        data = {
          status: ExpenseStatus.VOIDED,
          ...voidFields(actor, reason ?? 'Withdrawn by submitter.'),
        };
      }
      return {
        expense: expenseView(
          await auditResult(
            tx,
            'EXPENSE_' + action.toUpperCase(),
            'expense',
            await tx.expense.update({ where: { id }, data }),
          ),
          guide,
        ),
      };
    });
  }

  private ownership(userId?: string): Prisma.ExpenseWhereInput {
    return userId
      ? {
          submittedById: userId,
          staffAssignment: { staffMember: guideProfileWhere(userId) },
        }
      : {};
  }

  private async requireExpense(
    tx: Prisma.TransactionClient,
    id: string,
    userId?: string,
  ) {
    const expense = await tx.expense.findFirst({
      where: { id, ...this.ownership(userId) },
    });
    if (!expense) throw new NotFoundException('Expense not found.');
    return expense;
  }

  private async lockExpense(
    tx: Prisma.TransactionClient,
    id: string,
    userId?: string,
  ) {
    const initial = await this.requireExpense(tx, id, userId);
    const trip = initial.tripId ? await lockTrip(tx, initial.tripId) : null;
    await tx.$queryRaw`SELECT id FROM expenses WHERE id = ${id} FOR UPDATE`;
    return { trip, expense: await this.requireExpense(tx, id, userId) };
  }

  private requirePending(expense: Expense) {
    if (expense.status !== ExpenseStatus.PENDING)
      throw new ConflictException(
        'Only pending expenses can be changed or reviewed.',
      );
  }

  private requirePositiveNpr(amount: string, rate: string) {
    if (!nprValue({ amount, exchangeRateToNpr: rate }).gt(0))
      throw new BadRequestException(
        'An expense must convert to at least 0.01 NPR.',
      );
  }

  private async validateContext(
    tx: Prisma.TransactionClient,
    trip: Trip | null,
    input:
      | Pick<
          Expense,
          | 'staffAssignmentId'
          | 'tripAdvanceId'
          | 'fundingSource'
          | 'expenseDate'
        >
      | Pick<
          ExpenseInput,
          | 'staffAssignmentId'
          | 'tripAdvanceId'
          | 'fundingSource'
          | 'expenseDate'
        >,
    guide?: string,
  ) {
    const { staffAssignmentId, tripAdvanceId, fundingSource, expenseDate } =
      input;
    requirePastOrToday(expenseDate);
    if (
      (fundingSource === cash) !== Boolean(tripAdvanceId) ||
      ((fundingSource !== ExpenseFundingSource.COMPANY || guide) &&
        !staffAssignmentId) ||
      (guide && fundingSource === ExpenseFundingSource.COMPANY) ||
      (staffAssignmentId && !trip)
    )
      throw new BadRequestException(
        'Funding source, trip, assignment and advance must be consistent.',
      );
    if (trip && (expenseDate < trip.startDate || expenseDate > trip.endDate))
      throw new BadRequestException('Expense date must fall within the trip.');
    if (staffAssignmentId) {
      const assignment = await tx.staffAssignment.findUnique({
        where: { id: staffAssignmentId, tripId: trip?.id },
      });
      if (!assignment)
        throw new NotFoundException('Staff assignment not found.');
      if (guide) {
        await lockStaffRow(tx, assignment.staffMemberId);
        if (!(await ownsAssignment(tx, staffAssignmentId, guide)))
          throw new NotFoundException('Staff assignment not found.');
        if (
          !trip ||
          trip.status === TripStatus.CANCELLED ||
          trip.status === TripStatus.PLANNED ||
          !(
            [
              AssignmentStatus.ACCEPTED,
              AssignmentStatus.COMPLETED,
            ] as AssignmentStatus[]
          ).includes(assignment.status)
        )
          throw new ConflictException(
            'Expense submission requires an accepted or completed assignment on an operational trip.',
          );
      }
      if (
        expenseDate < assignment.startDate ||
        expenseDate > assignment.endDate
      )
        throw new BadRequestException(
          'Expense date must fall within the assignment.',
        );
    }
    if (tripAdvanceId) {
      const advance = await tx.tripAdvance.findUnique({
        where: { id: tripAdvanceId },
      });
      if (
        !advance ||
        advance.tripId !== trip?.id ||
        advance.staffAssignmentId !== staffAssignmentId
      )
        throw new ConflictException(
          'Select the advance issued for this assignment.',
        );
      if (advance.status !== TripAdvanceStatus.OPEN)
        throw new ConflictException('The linked advance must be open.');
    }
  }
}
