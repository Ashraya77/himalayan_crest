import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { dateOnly } from '../../common/validation/reservation.dto.js';
import { Prisma, type PrismaClient } from '../../generated/prisma/client.js';
import {
  guideProfileWhere,
  nepalDate,
  schedulingWrite,
} from '../../staff/staff-scheduling.js';
import { lockTrip } from '../../trips/services/trip-state.js';

const MoneyDecimal = Prisma.Decimal.clone({ precision: 50 });
type DecimalValue = string | Prisma.Decimal;
export const repeatableRead = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
};

export function money(value: DecimalValue = '0') {
  return new MoneyDecimal(value.toString());
}

export function sumMoney<T>(rows: T[], amount: (row: T) => DecimalValue) {
  return rows.reduce(
    (result, row) => result.plus(amount(row).toString()),
    money(),
  );
}

export function nprValue(row: {
  amount: DecimalValue;
  exchangeRateToNpr: DecimalValue;
}) {
  return money(row.amount)
    .times(row.exchangeRateToNpr.toString())
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function exchangeRate(currency: string, value?: string) {
  if (currency === 'NPR') {
    if (value && !money(value).equals(1))
      throw new BadRequestException('NPR exchange rate must be 1.');
    return '1';
  }
  if (!value)
    throw new BadRequestException(
      'Record an exchange rate for the foreign currency.',
    );
  return value;
}

export function requirePastOrToday(date: Date) {
  if (dateOnly(date) > nepalDate())
    throw new BadRequestException('The date cannot be in the future.');
}

export function transactionReference(prefix: string, idempotencyKey: string) {
  return 'HC-' + prefix + '-' + idempotencyKey.replace(/-/g, '').toUpperCase();
}

export function requestFingerprint(
  actor: string,
  parent: string | null,
  input: object,
) {
  return createHash('sha256')
    .update(JSON.stringify([actor, parent, input]))
    .digest('hex');
}

export function replay<T extends { requestHash: string }>(
  previous: T | null,
  hash: string,
) {
  if (previous && previous.requestHash !== hash) {
    throw new ConflictException(
      'This idempotency key was used for a different request.',
    );
  }
  return previous;
}

export async function financeWrite<T>(
  db: PrismaClient,
  write: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  try {
    return await db.$transaction(write, schedulingWrite);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      // A simultaneous request on another parent can win the unique key before it is visible.
      return db.$transaction(write, schedulingWrite);
    }
    throw error;
  }
}

export function transactionView<
  T extends { requestHash: string; idempotencyKey: string },
>(row: T) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Exclude internal request metadata from API responses.
  const { requestHash, idempotencyKey, ...view } = row;
  return view;
}

export function voidFields(voidedById: string, voidReason: string) {
  return { voidedById, voidReason, voidedAt: new Date() };
}

export async function lockAssignment(tx: Prisma.TransactionClient, id: string) {
  const row = await tx.staffAssignment.findUnique({
    where: { id },
    select: { tripId: true },
  });
  if (!row) throw new NotFoundException('Staff assignment not found.');
  const trip = await lockTrip(tx, row.tripId);
  const assignment = await tx.staffAssignment.findUniqueOrThrow({
    where: { id },
  });
  return { assignment, trip };
}

export async function ownsAssignment(
  tx: Prisma.TransactionClient,
  id: string,
  userId: string,
) {
  return tx.staffAssignment.findFirst({
    where: { id, staffMember: guideProfileWhere(userId) },
  });
}
