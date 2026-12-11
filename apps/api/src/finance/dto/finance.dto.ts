import { z } from 'zod';
import { paginationFields } from '../../common/validation/catalog.dto.js';
import { currencyInput } from '../../common/validation/money.dto.js';
import {
  calendarDateInput,
  noteInput,
} from '../../common/validation/reservation.dto.js';
import {
  ExpenseCategory,
  ExpenseFundingSource, 
  ExpenseStatus,
  PaymentMethod,
  StaffPaymentType,
} from '../../generated/prisma/enums.js';

const idempotencyKey = z.uuid().transform((value) => value.toLowerCase());
const positive = (pattern: RegExp) =>
  z
    .string()
    .regex(pattern)
    .refine((s) => /[1-9]/.test(s), 'Amount or rate must be positive.');
const amount = positive(/^\d{1,10}(\.\d{1,4})?$/);
const nprAmount = positive(/^\d{1,22}(\.\d{1,2})?$/);
const rate = positive(/^\d{1,6}(\.\d{1,8})?$/);
const ref = z.string().trim().min(1).max(200).optional();
const reason = z.string().trim().min(1).max(5000);
const fx = {
  amount,
  currency: currencyInput,
  exchangeRateToNpr: rate.optional(),
};
const method = {
  paymentMethod: z.enum(PaymentMethod),
  transactionReference: ref,
  notes: noteInput,
};

export const receiptBody = z.strictObject({
  ...fx,
  ...method,
  idempotencyKey,
  transactionDate: calendarDateInput,
});
export const refundBody = receiptBody.extend({ originalPaymentId: z.uuid() });
export const reasonBody = z.strictObject({ reason });
export const pageQuery = z.strictObject(paginationFields);
export const expenseQuery = pageQuery.extend({
  tripId: z.uuid().optional(),
  staffAssignmentId: z.uuid().optional(),
  status: z.enum(ExpenseStatus).optional(),
  category: z.enum(ExpenseCategory).optional(),
  from: calendarDateInput.optional(),
  to: calendarDateInput.optional(),
  scope: z.enum(['trip', 'general']).optional(),
});
const expenseDetails = {
  ...fx,
  category: z.enum(ExpenseCategory),
  description: z.string().trim().min(1).max(500),
  expenseDate: calendarDateInput,
  receiptReference: ref.nullable(),
  notes: noteInput,
};
export const expenseBody = z.strictObject({
  ...expenseDetails,
  idempotencyKey,
  tripId: z.uuid().optional(),
  staffAssignmentId: z.uuid().optional(),
  fundingSource: z.enum(ExpenseFundingSource),
  tripAdvanceId: z.uuid().optional(),
});
export const editExpenseBody = z
  .strictObject(expenseDetails)
  .partial()
  .refine(
    (input) => Object.keys(input).length > 0,
    'Supply at least one field.',
  );
export const staffPaymentBody = z.strictObject({
  ...method,
  idempotencyKey,
  paymentDate: calendarDateInput,
  type: z.enum(StaffPaymentType),
  amount: nprAmount.optional(),
  expenseId: z.uuid().optional(),
});
export const issueAdvanceBody = z.strictObject({
  idempotencyKey,
  staffAssignmentId: z.uuid(),
  amount: nprAmount,
  notes: noteInput,
});
export const advanceReturnBody = z.strictObject({
  idempotencyKey,
  amount: nprAmount,
  notes: noteInput,
});

export type ReceiptInput = z.infer<typeof receiptBody>;
export type RefundInput = z.infer<typeof refundBody>;
export type PageInput = z.infer<typeof pageQuery>;
export type ExpenseListInput = z.infer<typeof expenseQuery>;
export type ExpenseInput = z.infer<typeof expenseBody>;
export type EditExpenseInput = z.infer<typeof editExpenseBody>;
export type StaffPaymentInput = z.infer<typeof staffPaymentBody>;
export type AdvanceInput = z.infer<typeof issueAdvanceBody>;
export type AdvanceReturnInput = z.infer<typeof advanceReturnBody>;
