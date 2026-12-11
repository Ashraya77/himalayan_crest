import { auditResult } from '../../audit/business-audit.js';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { dateOnly } from '../../common/validation/reservation.dto.js';
import {
  PrismaClient,
  type Prisma,
  type StaffAssignment,
  type StaffPayment,
} from '../../generated/prisma/client.js';
import {
  AssignmentStatus,
  ExpenseFundingSource,
  ExpenseStatus,
  PaymentStatus,
  StaffPaymentType,
} from '../../generated/prisma/enums.js';
import type { PageInput, StaffPaymentInput } from '../dto/finance.dto.js';
import {
  financeWrite,
  lockAssignment,
  money,
  nprValue,
  ownsAssignment,
  replay,
  repeatableRead,
  requestFingerprint,
  requirePastOrToday,
  sumMoney,
  transactionReference,
  transactionView,
  voidFields,
} from './finance-support.js';

const reimbursedType = StaffPaymentType.REIMBURSEMENT;

export function compensationBalance(
  assignment: Pick<
    StaffAssignment,
    'dailyRate' | 'payableDays' | 'allowance' | 'status'
  >,
  payments: Pick<StaffPayment, 'status' | 'amount' | 'type'>[],
) {
  const wagePayments = payments.filter(
    (row) =>
      row.status === PaymentStatus.RECORDED && row.type !== reimbursedType,
  );
  const reimbursementPayments = payments.filter(
    (row) =>
      row.status === PaymentStatus.RECORDED && row.type === reimbursedType,
  );
  const agreed = money(assignment.dailyRate)
    .times(String(assignment.payableDays))
    .plus(assignment.allowance.toString());
  const paid = sumMoney(wagePayments, (row) => row.amount);
  const reimbursed = sumMoney(reimbursementPayments, (row) => row.amount);
  return {
    agreedNpr: agreed.toString(),
    paidNpr: paid.toString(),
    reimbursedNpr: reimbursed.toString(),
    outstandingNpr:
      assignment.status === AssignmentStatus.CANCELLED
        ? '0'
        : agreed.minus(paid).toString(),
  };
}

function staffPaymentView(row: StaffPayment, guide = false) {
  if (!guide)
    return { ...transactionView(row), paymentDate: dateOnly(row.paymentDate) };
  const {
    id,
    reference,
    type,
    amount,
    staffAssignmentId,
    expenseId,
    paymentMethod,
    paymentDate,
    status,
  } = row;
  return {
    id,
    reference,
    type,
    amount,
    staffAssignmentId,
    expenseId,
    paymentMethod,
    paymentDate: dateOnly(paymentDate),
    status,
  };
}

@Injectable()
export class StaffPaymentsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  record(staffAssignmentId: string, actor: string, input: StaffPaymentInput) {
    const hash = requestFingerprint(actor, staffAssignmentId, input);
    return financeWrite(this.db, async (tx) => {
      const { assignment } = await lockAssignment(tx, staffAssignmentId);
      const previous = replay(
        await tx.staffPayment.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        }),
        hash,
      );
      if (previous) return { payment: staffPaymentView(previous) };
      requirePastOrToday(input.paymentDate);
      let amount = input.amount;
      if (input.type === reimbursedType) {
        if (!input.expenseId || amount)
          throw new BadRequestException(
            'Provide an expense ID. The reimbursement amount is calculated from the expense.',
          );
        const expense = await tx.expense.findUnique({
          where: { id: input.expenseId, staffAssignmentId },
        });
        if (
          !expense ||
          expense.status !== ExpenseStatus.APPROVED ||
          expense.fundingSource !== ExpenseFundingSource.STAFF_PERSONAL
        )
          throw new ConflictException(
            'Select an approved staff-funded expense for this assignment.',
          );
        if (input.paymentDate < expense.expenseDate)
          throw new BadRequestException(
            'A reimbursement cannot precede the expense date.',
          );
        if (
          await tx.staffPayment.count({
            where: { expenseId: expense.id, status: PaymentStatus.RECORDED },
          })
        )
          throw new ConflictException(
            'This expense has already been reimbursed.',
          );
        amount = nprValue(expense).toString();
      } else {
        if (!amount || input.expenseId)
          throw new BadRequestException(
            'Enter the NPR amount for a compensation payment.',
          );
        const payments = await tx.staffPayment.findMany({
          where: { staffAssignmentId, status: PaymentStatus.RECORDED },
        });
        if (
          money(amount).gt(
            compensationBalance(assignment, payments).outstandingNpr,
          )
        )
          throw new ConflictException(
            'Payment exceeds the outstanding compensation.',
          );
      }
      const payment = await auditResult(
        tx,
        'STAFF_PAYMENT_RECORDED',
        'staff_payment',
        await tx.staffPayment.create({
          data: {
            ...input,
            amount,
            staffAssignmentId,
            recordedById: actor,
            requestHash: hash,
            reference: transactionReference('S', input.idempotencyKey),
          },
        }),
      );
      return { payment: staffPaymentView(payment) };
    });
  }

  void(staffAssignmentId: string, id: string, actor: string, reason: string) {
    return financeWrite(this.db, async (tx) => {
      await lockAssignment(tx, staffAssignmentId);
      const payment = await tx.staffPayment.findUnique({
        where: { id, staffAssignmentId },
      });
      if (!payment) throw new NotFoundException('Staff payment not found.');
      if (payment.status !== PaymentStatus.RECORDED)
        throw new ConflictException('Staff payment is already voided.');
      return {
        payment: staffPaymentView(
          await auditResult(
            tx,
            'STAFF_PAYMENT_VOIDED',
            'staff_payment',
            await tx.staffPayment.update({
              where: { id },
              data: {
                status: PaymentStatus.VOIDED,
                ...voidFields(actor, reason),
              },
            }),
          ),
        ),
      };
    });
  }

  list(
    staffAssignmentId: string,
    { offset, limit }: PageInput,
    userId?: string,
  ) {
    return this.db.$transaction(async (tx) => {
      await this.requireAssignment(tx, staffAssignmentId, userId);
      const where = { staffAssignmentId };
      const payments = await tx.staffPayment.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ paymentDate: 'desc' }, { id: 'asc' }],
      });
      const total = await tx.staffPayment.count({ where });
      return {
        payments: payments.map((row) => staffPaymentView(row, Boolean(userId))),
        total,
        offset,
        limit,
      };
    }, repeatableRead);
  }

  summary(staffAssignmentId: string, userId?: string) {
    return this.db.$transaction(async (tx) => {
      const assignment = await this.requireAssignment(
        tx,
        staffAssignmentId,
        userId,
      );
      const payments = await tx.staffPayment.findMany({
        where: { staffAssignmentId, status: PaymentStatus.RECORDED },
      });
      return {
        staffAssignmentId,
        dailyRateNpr: assignment.dailyRate.toString(),
        payableDays: assignment.payableDays,
        allowanceNpr: assignment.allowance.toString(),
        ...compensationBalance(assignment, payments),
      };
    }, repeatableRead);
  }

  private async requireAssignment(
    tx: Prisma.TransactionClient,
    id: string,
    userId?: string,
  ) {
    const assignment = userId
      ? await ownsAssignment(tx, id, userId)
      : await tx.staffAssignment.findUnique({ where: { id } });
    if (!assignment) throw new NotFoundException('Staff assignment not found.');
    return assignment;
  }
}
