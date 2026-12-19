import { z } from 'zod';
import { paginationFields } from '../../common/validation/catalog.dto.js';
import {
  currencyInput,
  monetaryAmount,
} from '../../common/validation/money.dto.js';
import {
  calendarDateInput,
  contactFields,
  groupSizeInput,
  hasContact,
  noteInput,
} from '../../common/validation/reservation.dto.js';
import { InquirySource, InquiryStatus } from '../../generated/prisma/enums.js';

const inquiryFields = {
  ...contactFields,
  packageId: z.uuid().nullable().optional(),
  preferredStartDate: calendarDateInput.nullable().optional(),
  preferredEndDate: calendarDateInput.nullable().optional(),
  groupSize: groupSizeInput.nullable().optional(),
  message: noteInput,
};
const internalFields = {
  customerId: z.uuid().nullable().optional(),
  quotedAmount: monetaryAmount.nullable().optional(),
  quotedCurrency: currencyInput.nullable().optional(),
  notes: noteInput,
  nextFollowUpAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .nullable()
    .optional(),
};

export const publicInquiryBody = z
  .strictObject(inquiryFields)
  .refine(hasContact, 'Provide an email address or phone number.');

export const createInquiryBody = z
  .strictObject({
    ...inquiryFields,
    ...internalFields,
    source: z.enum(InquirySource),
  })
  .refine(hasContact, 'Provide an email address or phone number.');

export const inquiryStatusBody = z.strictObject({
  status: z.enum(['NEW', 'CONTACTED', 'NEGOTIATING', 'CLOSED', 'LOST']),
});

export const updateInquiryBody = z
  .strictObject({
    ...inquiryFields,
    ...internalFields,
    ...inquiryStatusBody.shape,
    expectedUpdatedAt: z.iso.datetime(),
  })
  .partial()
  .refine(
    (data) => Object.keys(data).some((key) => key !== 'expectedUpdatedAt'),
    'Supply at least one field.',
  );

export const inquiryListQuery = z
  .strictObject({
    ...paginationFields,
    source: z.enum(InquirySource).optional(),
    status: z.enum(InquiryStatus).optional(),
    packageId: z.uuid().optional(),
    followUpDate: calendarDateInput.optional(),
    queue: z.enum(['open', 'overdue', 'scheduled']).optional(),
  })
  .refine(
    ({ queue, status, followUpDate }) => !queue || (!status && !followUpDate),
    'Use queue separately from status and followUpDate.',
  );

export type PublicInquiryInput = z.infer<typeof publicInquiryBody>;
export type CreateInquiryInput = z.infer<typeof createInquiryBody>;
export type UpdateInquiryInput = z.infer<typeof updateInquiryBody>;
export type InquiryStatusInput = z.infer<typeof inquiryStatusBody>;
export type InquiryListInput = z.infer<typeof inquiryListQuery>;
