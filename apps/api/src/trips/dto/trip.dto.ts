import { z } from 'zod';
import { paginationFields } from '../../common/validation/catalog.dto.js';
import { decimalInput } from '../../common/validation/money.dto.js';
import {
  calendarDateInput,
  groupSizeInput,
  noteInput,
} from '../../common/validation/reservation.dto.js';
import {
  AssignmentRole,
  TripStatus,
  TripType,
} from '../../generated/prisma/enums.js';
import { createDayBody } from '../../packages/dto/package-content.dto.js';

const dates = { startDate: calendarDateInput, endDate: calendarDateInput };
const tripFields = {
  ...dates,
  title: z.string().trim().min(1).max(200),
  type: z.enum(TripType),
  capacity: groupSizeInput,
  notes: noteInput,
};
const nprInput = decimalInput(/^\d{1,10}(\.\d{1,2})?$/);

export const itineraryInput = z.array(createDayBody).min(1);
export const createTripBody = z.strictObject({
  packageId: z.uuid(),
  ...tripFields,
});
export const updateTripBody = z
  .strictObject({ ...tripFields, itinerarySnapshot: itineraryInput })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');
export const tripBookingBody = z.strictObject({ bookingId: z.uuid() });
export const cancelTripBody = z.strictObject({
  reason: z.string().trim().min(1).max(5000),
});
export const tripListQuery = z.strictObject({
  period: z.literal('upcoming').optional(),
  ...paginationFields,
  packageId: z.uuid().optional(),
  staffMemberId: z.uuid().optional(),
  type: z.enum(TripType).optional(),
  status: z.enum(TripStatus).optional(),
  from: calendarDateInput.optional(),
  to: calendarDateInput.optional(),
});

const assignmentFields = {
  ...dates,
  role: z.enum(AssignmentRole),
  dailyRate: nprInput.optional(),
  payableDays: groupSizeInput,
  allowance: nprInput.optional(),
  notes: noteInput,
};
export const createAssignmentBody = z.strictObject({
  staffMemberId: z.uuid(),
  ...assignmentFields,
});
export const updateAssignmentBody = z
  .strictObject(assignmentFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export const eligibleStaffQuery = z.strictObject({
  ...paginationFields,
  role: z.enum(AssignmentRole),
  startDate: calendarDateInput.optional(),
  endDate: calendarDateInput.optional(),
});

export const guideAssignmentQuery = z.strictObject({
  ...paginationFields,
  period: z.enum(['upcoming', 'current', 'historical']).optional(),
});

export type CreateTripInput = z.infer<typeof createTripBody>;
export type UpdateTripInput = z.infer<typeof updateTripBody>;
export type TripListInput = z.infer<typeof tripListQuery>;
export type CreateAssignmentInput = z.infer<typeof createAssignmentBody>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentBody>;
export type EligibleStaffInput = z.infer<typeof eligibleStaffQuery>;
export type GuideAssignmentInput = z.infer<typeof guideAssignmentQuery>;
