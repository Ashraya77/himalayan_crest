import { z } from 'zod';
import { paginationFields } from '../../common/validation/catalog.dto.js';
import {
  calendarDateInput,
  noteInput,
} from '../../common/validation/reservation.dto.js';
import {
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  PermitStatus,
  TripTaskCategory,
  TripUpdateStatus,
} from '../../generated/prisma/enums.js';

const title = z.string().trim().min(1).max(200);
const text = z.string().trim().min(1).max(5000);
const optionalLabel = (length: number) =>
  z.string().trim().min(1).max(length).nullable().optional();
const date = calendarDateInput.nullable().optional();

export const reasonBody = z.strictObject({ reason: text });
export const taskBody = z.strictObject({
  title,
  description: noteInput,
  category: z.enum(TripTaskCategory),
  isRequired: z.boolean().optional(),
  assignedStaffAssignmentId: z.uuid().nullable().optional(),
  dueDate: date,
});
export const editTaskBody = taskBody
  .partial()
  .refine((row) => Object.keys(row).length > 0, 'Supply at least one field.');

export const permitBody = z.strictObject({
  name: title,
  travelerId: z.uuid().nullable().optional(),
  permitNumber: optionalLabel(100),
  issuingAuthority: optionalLabel(200),
  status: z.enum(PermitStatus).optional(),
  issuedAt: date,
  validFrom: date,
  validUntil: date,
  documentReference: optionalLabel(500),
  notes: noteInput,
});
export const editPermitBody = permitBody
  .partial()
  .refine((row) => Object.keys(row).length > 0, 'Supply at least one field.');

export const reportUpdateBody = z.strictObject({
  staffAssignmentId: z.uuid(),
  correctsUpdateId: z.uuid().optional(),
  dayNumber: z.number().int().min(1).max(2147483647).optional(),
  location: optionalLabel(200),
  title,
  message: text,
  status: z.enum(TripUpdateStatus),
});
const incidentFields = {
  category: z.enum(IncidentCategory),
  severity: z.enum(IncidentSeverity),
  title,
  description: text,
  location: optionalLabel(200),
  occurredAt: z.iso
    .datetime({ offset: true })
    .refine(
      (value) => new Date(value).getUTCFullYear() >= 1000,
      'Date is out of range.',
    )
    .transform((value) => new Date(value)),
};
export const adminIncidentBody = z.strictObject({
  ...incidentFields,
  staffAssignmentId: z.uuid().optional(),
});
export const guideIncidentBody = z.strictObject({
  ...incidentFields,
  staffAssignmentId: z.uuid(),
});

export const operationsPage = z.strictObject(paginationFields);
export const incidentQuery = operationsPage.extend({
  tripId: z.uuid().optional(),
  category: z.enum(IncidentCategory).optional(),
  severity: z.enum(IncidentSeverity).optional(),
  status: z.enum(IncidentStatus).optional(),
});
export type TaskInput = z.infer<typeof taskBody>;
export type TaskEdit = z.infer<typeof editTaskBody>;
export type PermitInput = z.infer<typeof permitBody>;
export type PermitEdit = z.infer<typeof editPermitBody>;
export type UpdateInput = z.infer<typeof reportUpdateBody>;
export type IncidentInput = z.infer<typeof adminIncidentBody>;
export type GuideIncidentInput = z.infer<typeof guideIncidentBody>;
export type OperationsPage = z.infer<typeof operationsPage>;
export type IncidentQuery = z.infer<typeof incidentQuery>;
