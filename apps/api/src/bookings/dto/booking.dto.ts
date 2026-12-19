import { z } from 'zod';
import { paginationFields } from '../../common/validation/catalog.dto.js';
import {
  currencyInput,
  monetaryAmount,
} from '../../common/validation/money.dto.js';
import {
  calendarDateInput,
  contactFields,
  dateOnly,
  groupSizeInput,
  nationalityInput,
  noteInput,
  phoneInput,
} from '../../common/validation/reservation.dto.js';
import { BookingStatus, InquirySource } from '../../generated/prisma/enums.js';

const editableBookingFields = {
  startDate: calendarDateInput,
  endDate: calendarDateInput,
  groupSize: groupSizeInput,
  totalAmount: monetaryAmount,
  currency: currencyInput,
  specialRequests: noteInput,
  notes: noteInput,
};

export const confirmBookingBody = z.strictObject({
  expectedUpdatedAt: z.iso.datetime().optional(),
});

export const createBookingBody = z.strictObject({
  ...editableBookingFields,
  customerId: z.uuid(),
  packageId: z.uuid(),
  source: z.enum(InquirySource),
});

export const convertInquiryBody = z.strictObject({
  ...editableBookingFields,
  customerId: z.uuid().optional(),
  packageId: z.uuid().optional(),
});

export const updateBookingBody = z
  .strictObject(editableBookingFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export const cancelBookingBody = z.strictObject({
  reason: z.string().trim().min(1).max(5000),
});

export const bookingListQuery = z.strictObject({
  ...paginationFields,
  status: z.enum(BookingStatus).optional(),
  source: z.enum(InquirySource).optional(),
  packageId: z.uuid().optional(),
  customerId: z.uuid().optional(),
  startFrom: calendarDateInput.optional(),
  startTo: calendarDateInput.optional(),
});

const travelerFields = {
  ...contactFields,
  nationality: nationalityInput.nullable().optional(),
  dateOfBirth: calendarDateInput
    .refine(
      (date) => dateOnly(date) <= dateOnly(new Date()),
      'Date of birth cannot be in the future.',
    )
    .nullable()
    .optional(),
  emergencyContactName: contactFields.fullName.nullable().optional(),
  emergencyContactPhone: phoneInput.nullable().optional(),
  dietaryRequirements: z.string().trim().min(1).max(500).nullable().optional(),
  specialRequirements: noteInput,
};

export const createTravelerBody = z.strictObject(travelerFields);
export const updateTravelerBody = createTravelerBody
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export type CreateBookingInput = z.infer<typeof createBookingBody>;
export type ConvertInquiryInput = z.infer<typeof convertInquiryBody>;
export type UpdateBookingInput = z.infer<typeof updateBookingBody>;
export type BookingListInput = z.infer<typeof bookingListQuery>;
export type CreateTravelerInput = z.infer<typeof createTravelerBody>;
export type UpdateTravelerInput = z.infer<typeof updateTravelerBody>;
