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
  type Booking,
  type Payment,
  type Prisma,
} from '../../generated/prisma/client.js';
import {
  BookingStatus,
  PaymentStatus,
  PaymentType,
} from '../../generated/prisma/enums.js';
import type {
  PageInput,
  ReceiptInput,
  RefundInput,
} from '../dto/finance.dto.js';
import {
  exchangeRate,
  financeWrite,
  money,
  nprValue,
  replay,
  repeatableRead,
  requestFingerprint,
  requirePastOrToday,
  sumMoney,
  transactionReference,
  transactionView,
  voidFields,
} from './finance-support.js';

const recorded = PaymentStatus.RECORDED;

export function paymentBalance(
  booking: Pick<Booking, 'totalAmount' | 'currency'>,
  payments: Payment[],
) {
  const receipts = payments.filter(
    (row) => row.status === recorded && row.type === PaymentType.RECEIPT,
  );
  const refunds = payments.filter(
    (row) => row.status === recorded && row.type === PaymentType.REFUND,
  );
  const agreed = money(booking.totalAmount);
  const received = sumMoney(receipts, (row) => row.amount);
  const refunded = sumMoney(refunds, (row) => row.amount);
  const net = received.minus(refunded);
  const outstanding = agreed.minus(net);
  const paymentStatus = received.isZero()
    ? agreed.isZero()
      ? 'PAID'
      : 'UNPAID'
    : net.isZero()
      ? agreed.isZero()
        ? 'PAID'
        : 'REFUNDED'
      : outstanding.isZero()
        ? 'PAID'
        : 'PARTIALLY_PAID';
  return {
    currency: booking.currency,
    agreedAmount: agreed.toString(),
    totalReceived: received.toString(),
    totalRefunded: refunded.toString(),
    netReceived: net.toString(),
    outstandingBalance: outstanding.toString(),
    receivedNpr: sumMoney(receipts, nprValue).toString(),
    refundedNpr: sumMoney(refunds, nprValue).toString(),
    paymentStatus,
  };
}

function paymentView(row: Payment) {
  return {
    ...transactionView(row),
    transactionDate: dateOnly(row.transactionDate),
  };
}

@Injectable()
export class PaymentsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  record(bookingId: string, actor: string, input: ReceiptInput | RefundInput) {
    const hash = requestFingerprint(actor, bookingId, input);
    return financeWrite(this.db, async (tx) => {
      const booking = await this.lockBooking(tx, bookingId);
      const previous = replay(
        await tx.payment.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        }),
        hash,
      );
      if (previous) return { payment: paymentView(previous) };
      requirePastOrToday(input.transactionDate);
      if (input.currency !== booking.currency)
        throw new BadRequestException(
          'Payment currency must match the booking currency.',
        );
      const rate = exchangeRate(input.currency, input.exchangeRateToNpr);
      const payments = await tx.payment.findMany({
        where: { bookingId, status: recorded },
      });
      const balance = paymentBalance(booking, payments);
      const originalPaymentId =
        'originalPaymentId' in input ? input.originalPaymentId : undefined;
      if (originalPaymentId) {
        const original = payments.find(
          (row) =>
            row.id === originalPaymentId && row.type === PaymentType.RECEIPT,
        );
        if (!original)
          throw new ConflictException(
            'Select a recorded receipt from this booking.',
          );
        if (input.transactionDate < original.transactionDate)
          throw new BadRequestException(
            'A refund date cannot precede its receipt.',
          );
        const alreadyRefunded = sumMoney(
          payments.filter((row) => row.originalPaymentId === original.id),
          (row) => row.amount,
        );
        if (
          money(input.amount).gt(
            money(original.amount).minus(alreadyRefunded),
          ) ||
          money(input.amount).gt(balance.netReceived)
        )
          throw new ConflictException('Refund exceeds the refundable balance.');
      } else if (
        booking.status === BookingStatus.CANCELLED ||
        money(input.amount).gt(balance.outstandingBalance)
      ) {
        throw new ConflictException(
          'Receipt exceeds the outstanding balance or the booking is cancelled.',
        );
      }
      const payment = await auditResult(
        tx,
        originalPaymentId ? 'REFUND_RECORDED' : 'RECEIPT_RECORDED',
        'payment',
        await tx.payment.create({
          data: {
            ...input,
            bookingId,
            originalPaymentId,
            recordedById: actor,
            exchangeRateToNpr: rate,
            requestHash: hash,
            reference: transactionReference('P', input.idempotencyKey),
            type: originalPaymentId ? PaymentType.REFUND : PaymentType.RECEIPT,
          },
        }),
      );
      return { payment: paymentView(payment) };
    });
  }

  void(bookingId: string, id: string, actor: string, reason: string) {
    return financeWrite(this.db, async (tx) => {
      const booking = await this.lockBooking(tx, bookingId);
      const row = await tx.payment.findUnique({ where: { id, bookingId } });
      if (!row) throw new NotFoundException('Payment not found.');
      if (row.status !== recorded)
        throw new ConflictException('Payment is already voided.');
      const payments = await tx.payment.findMany({
        where: { bookingId, status: recorded },
      });
      if (payments.some((payment) => payment.originalPaymentId === id))
        throw new ConflictException(
          'Void the recorded dependent refunds first.',
        );
      const remaining = paymentBalance(
        booking,
        payments.filter((payment) => payment.id !== id),
      );
      if (
        money(remaining.outstandingBalance).isNegative() ||
        money(remaining.netReceived).isNegative()
      )
        throw new ConflictException(
          'Voiding this transaction would invalidate the booking balance.',
        );
      return {
        payment: paymentView(
          await auditResult(
            tx,
            'PAYMENT_VOIDED',
            'payment',
            await tx.payment.update({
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

  list(bookingId: string, { offset, limit }: PageInput) {
    return this.db.$transaction(async (tx) => {
      await this.requireBooking(tx, bookingId);
      const where = { bookingId };
      const payments = await tx.payment.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ transactionDate: 'desc' }, { id: 'asc' }],
      });
      const total = await tx.payment.count({ where });
      return { payments: payments.map(paymentView), total, offset, limit };
    }, repeatableRead);
  }

  summary(bookingId: string) {
    return this.db.$transaction(async (tx) => {
      const booking = await this.requireBooking(tx, bookingId);
      const payments = await tx.payment.findMany({
        where: { bookingId, status: recorded },
      });
      return {
        bookingId,
        bookingStatus: booking.status,
        ...paymentBalance(booking, payments),
      };
    }, repeatableRead);
  }

  private async lockBooking(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id} FOR UPDATE`;
    return this.requireBooking(tx, id);
  }

  private async requireBooking(tx: Prisma.TransactionClient, id: string) {
    const booking = await tx.booking.findUnique({ where: { id } });
    if (!booking) throw new NotFoundException('Booking not found.');
    return booking;
  }
}
