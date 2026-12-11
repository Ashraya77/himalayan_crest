import { auditResult } from '../../audit/business-audit.js';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import {
  PrismaClient,
  type Prisma,
  type TripAdvance,
} from '../../generated/prisma/client.js';
import {
  AssignmentStatus,
  ExpenseStatus,
  PaymentStatus,
  TripAdvanceStatus,
  TripStatus,
} from '../../generated/prisma/enums.js';
import {
  guideProfileWhere,
  lockStaffRow,
} from '../../staff/staff-scheduling.js';
import { lockTrip, requireTrip } from '../../trips/services/trip-state.js';
import type {
  AdvanceInput,
  AdvanceReturnInput,
  PageInput,
} from '../dto/finance.dto.js';
import {
  financeWrite,
  money,
  nprValue,
  replay,
  repeatableRead,
  requestFingerprint,
  sumMoney,
  transactionReference,
  transactionView,
  voidFields,
} from './finance-support.js';

export async function advanceBalance(
  tx: Prisma.TransactionClient,
  advance: TripAdvance,
) {
  const expenses = await tx.expense.findMany({
    where: { tripAdvanceId: advance.id, status: ExpenseStatus.APPROVED },
    select: { amount: true, exchangeRateToNpr: true },
  });
  const approved = sumMoney(expenses, nprValue);
  return {
    approvedExpenseNpr: approved.toString(),
    outstandingNpr:
      advance.status === TripAdvanceStatus.VOIDED
        ? '0'
        : money(advance.amount)
            .minus(advance.returnedAmount)
            .minus(approved)
            .toString(),
  };
}

function requireOpen(advance: TripAdvance) {
  if (advance.status !== TripAdvanceStatus.OPEN)
    throw new ConflictException('Advance must be open.');
}

@Injectable()
export class AdvancesService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  issue(tripId: string, actor: string, input: AdvanceInput) {
    const hash = requestFingerprint(actor, tripId, input);
    return financeWrite(this.db, async (tx) => {
      const trip = await lockTrip(tx, tripId);
      const previous = replay(
        await tx.tripAdvance.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        }),
        hash,
      );
      if (previous) return { advance: transactionView(previous) };
      const assignment = await tx.staffAssignment.findUnique({
        where: { id: input.staffAssignmentId, tripId },
        select: { staffMemberId: true },
      });
      if (!assignment)
        throw new NotFoundException('Staff assignment not found.');
      await lockStaffRow(tx, assignment.staffMemberId);
      const eligible = await tx.staffAssignment.findFirst({
        where: {
          id: input.staffAssignmentId,
          status: AssignmentStatus.ACCEPTED,
          role: { in: ['LEAD_GUIDE', 'ASSISTANT_GUIDE'] },
          staffMember: { ...guideProfileWhere(), userId: { not: null } },
        },
        select: { id: true },
      });
      if (
        !eligible ||
        (trip.status !== TripStatus.CONFIRMED &&
          trip.status !== TripStatus.IN_PROGRESS)
      )
        throw new ConflictException(
          'Issuing cash requires a confirmed or active trip and an accepted, active guide assignment.',
        );
      return {
        advance: transactionView(
          await auditResult(
            tx,
            'ADVANCE_ISSUED',
            'trip_advance',
            await tx.tripAdvance.create({
              data: {
                ...input,
                tripId,
                issuedById: actor,
                requestHash: hash,
                reference: transactionReference('A', input.idempotencyKey),
              },
            }),
          ),
        ),
      };
    });
  }

  recordReturn(id: string, actor: string, input: AdvanceReturnInput) {
    const hash = requestFingerprint(actor, id, input);
    return financeWrite(this.db, async (tx) => {
      const advance = await this.lockAdvance(tx, id);
      const previous = replay(
        await tx.tripAdvanceReturn.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        }),
        hash,
      );
      if (previous) return { cashReturn: transactionView(previous) };
      requireOpen(advance);
      if (
        money(input.amount).gt(
          (await advanceBalance(tx, advance)).outstandingNpr,
        )
      )
        throw new ConflictException(
          'Cash return exceeds the unresolved advance balance.',
        );
      const cashReturn = await auditResult(
        tx,
        'ADVANCE_RETURN_RECORDED',
        'advance_return',
        await tx.tripAdvanceReturn.create({
          data: {
            ...input,
            tripAdvanceId: id,
            recordedById: actor,
            requestHash: hash,
          },
        }),
      );
      await this.refreshReturns(tx, id);
      return { cashReturn: transactionView(cashReturn) };
    });
  }

  voidReturn(id: string, returnId: string, actor: string, reason: string) {
    return financeWrite(this.db, async (tx) => {
      const advance = await this.lockAdvance(tx, id);
      requireOpen(advance);
      const row = await tx.tripAdvanceReturn.findUnique({
        where: { id: returnId, tripAdvanceId: id },
      });
      if (!row) throw new NotFoundException('Cash return not found.');
      if (row.status !== PaymentStatus.RECORDED)
        throw new ConflictException('Cash return is already voided.');
      const cashReturn = await auditResult(
        tx,
        'ADVANCE_RETURN_VOIDED',
        'advance_return',
        await tx.tripAdvanceReturn.update({
          where: { id: returnId },
          data: { status: PaymentStatus.VOIDED, ...voidFields(actor, reason) },
        }),
      );
      await this.refreshReturns(tx, id);
      return { cashReturn: transactionView(cashReturn) };
    });
  }

  settle(id: string, actor: string) {
    return financeWrite(this.db, async (tx) => {
      const advance = await this.lockAdvance(tx, id);
      requireOpen(advance);
      if (
        !money((await advanceBalance(tx, advance)).outstandingNpr).isZero() ||
        (await tx.expense.count({
          where: { tripAdvanceId: id, status: ExpenseStatus.PENDING },
        }))
      )
        throw new ConflictException(
          'Reconcile the full cash balance and review pending expenses before settling.',
        );
      return {
        advance: transactionView(
          await auditResult(
            tx,
            'ADVANCE_SETTLED',
            'trip_advance',
            await tx.tripAdvance.update({
              where: { id },
              data: {
                status: TripAdvanceStatus.SETTLED,
                settledAt: new Date(),
                settledById: actor,
              },
            }),
          ),
        ),
      };
    });
  }

  void(id: string, actor: string, reason: string) {
    return financeWrite(this.db, async (tx) => {
      const advance = await this.lockAdvance(tx, id);
      requireOpen(advance);
      if (
        !advance.returnedAmount.isZero() ||
        (await tx.expense.count({
          where: {
            tripAdvanceId: id,
            status: { in: [ExpenseStatus.PENDING, ExpenseStatus.APPROVED] },
          },
        }))
      )
        throw new ConflictException(
          'Resolve linked expenses and void any incorrect returns first.',
        );
      return {
        advance: transactionView(
          await auditResult(
            tx,
            'ADVANCE_VOIDED',
            'trip_advance',
            await tx.tripAdvance.update({
              where: { id },
              data: {
                status: TripAdvanceStatus.VOIDED,
                ...voidFields(actor, reason),
              },
            }),
          ),
        ),
      };
    });
  }

  list(
    page: PageInput,
    filter: { tripId?: string; userId?: string; open?: boolean },
  ) {
    const { offset, limit } = page;
    return this.db.$transaction(async (tx) => {
      if (filter.tripId) await requireTrip(tx, filter.tripId);
      const where: Prisma.TripAdvanceWhereInput = {
        tripId: filter.tripId,
        status: filter.open ? TripAdvanceStatus.OPEN : undefined,
        staffAssignment: filter.userId
          ? { staffMember: guideProfileWhere(filter.userId) }
          : undefined,
      };
      const rows = await tx.tripAdvance.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ issuedAt: 'desc' }, { id: 'asc' }],
      });
      const total = await tx.tripAdvance.count({ where });
      const advances = await Promise.all(
        rows.map(async (row) => ({
          ...this.view(row, filter.userId),
          ...(await advanceBalance(tx, row)),
        })),
      );
      return { advances, total, offset, limit };
    }, repeatableRead);
  }

  get(id: string, userId?: string) {
    return this.db.$transaction(async (tx) => {
      const row = await tx.tripAdvance.findUnique({
        where: {
          id,
          staffAssignment: userId
            ? { staffMember: guideProfileWhere(userId) }
            : undefined,
        },
        include: {
          returns: { orderBy: [{ returnedAt: 'desc' }, { id: 'asc' }] },
        },
      });
      if (!row) throw new NotFoundException('Advance not found.');
      const { returns, ...advance } = row;
      return {
        advance: {
          ...this.view(advance, userId),
          ...(await advanceBalance(tx, advance)),
        },
        returns: returns.map((cash) =>
          userId
            ? {
                id: cash.id,
                amount: cash.amount,
                returnedAt: cash.returnedAt,
                status: cash.status,
              }
            : transactionView(cash),
        ),
      };
    }, repeatableRead);
  }

  private view(row: TripAdvance, userId?: string) {
    if (!userId) return transactionView(row);
    const {
      id,
      tripId,
      staffAssignmentId,
      reference,
      amount,
      status,
      issuedAt,
      returnedAt,
      returnedAmount,
    } = row;
    return {
      id,
      tripId,
      staffAssignmentId,
      reference,
      amount,
      status,
      issuedAt,
      returnedAt,
      returnedAmount,
    };
  }

  private async lockAdvance(tx: Prisma.TransactionClient, id: string) {
    const advance = await tx.tripAdvance.findUnique({
      where: { id },
      select: { tripId: true },
    });
    if (!advance) throw new NotFoundException('Advance not found.');
    await lockTrip(tx, advance.tripId);
    return tx.tripAdvance.findUniqueOrThrow({ where: { id } });
  }

  private async refreshReturns(tx: Prisma.TransactionClient, id: string) {
    const returns = await tx.tripAdvanceReturn.aggregate({
      where: { tripAdvanceId: id, status: PaymentStatus.RECORDED },
      _sum: { amount: true },
      _max: { returnedAt: true },
    });
    await tx.tripAdvance.update({
      where: { id },
      data: {
        returnedAmount: returns._sum.amount ?? '0',
        returnedAt: returns._max.returnedAt,
      },
    });
  }
}
