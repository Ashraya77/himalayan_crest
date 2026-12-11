import { z } from 'zod';
import { EmploymentType, StaffType } from '../../generated/prisma/enums.js';
import {
  emailInput,
  fullNameInput,
  passwordInput,
} from '../../auth/dto/credentials.dto.js';

const phone = z.string().trim().min(1).max(32);
const date = z.iso
  .date()
  .refine((value) => value >= '1000-01-01', 'Date is out of range.');
const tags = z.array(z.string().trim().min(1).max(100)).max(100);
const amountPattern = /^\d{1,10}(\.\d{1,2})?$/;
const amount = z.union([
  z.string().regex(amountPattern),
  z
    .number()
    .min(0)
    .max(9999999999.99)
    .refine(
      (value) => amountPattern.test(String(value)),
      'Use at most two decimal places.',
    ),
]);

const personalFields = {
  fullName: fullNameInput,
  phone,
  email: emailInput.nullable().optional(),
  photoUrl: z
    .url({ protocol: /^https?$/ })
    .max(2048)
    .nullable()
    .optional(),
  languages: tags.default([]),
  expertise: tags.default([]),
  emergencyContactName: fullNameInput.nullable().optional(),
  emergencyContactPhone: phone.nullable().optional(),
};

export const createStaffBody = z.strictObject({
  ...personalFields,
  type: z.enum(StaffType),
  employmentType: z.enum(EmploymentType),
  licenseNumber: z.string().trim().min(1).max(100).nullable().optional(),
  licenseExpiresAt: date.nullable().optional(),
  yearsOfExperience: z
    .number()
    .int()
    .min(0)
    .max(2147483647)
    .nullable()
    .optional(),
  dailyRate: amount.nullable().optional(),
  notes: z.string().trim().max(10000).nullable().optional(),
});

export const updateStaffBody = createStaffBody
  .partial()
  // Zod applies defaults inside optional fields. Patch requests must leave omitted arrays alone.
  .extend({ languages: tags.optional(), expertise: tags.optional() })
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export const updateOwnStaffBody = z
  .strictObject(personalFields)
  .partial()
  .extend({ languages: tags.optional(), expertise: tags.optional() })
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export const setStaffStatusBody = z.strictObject({ isActive: z.boolean() });

export const guideLoginBody = z.union([
  z.strictObject({ email: emailInput, password: passwordInput.optional() }),
  z.strictObject({ userId: z.uuid() }),
]);

export const availabilityBody = z
  .strictObject({
    startDate: date,
    endDate: date,
    reason: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .refine(({ startDate, endDate }) => startDate <= endDate, {
    path: ['endDate'],
    message: 'End date must be on or after the start date.',
  });

const activeFilter = z.enum(['true', 'false']);
export const listStaffQuery = z.strictObject({
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().min(1).max(200).optional(),
  type: z.enum(StaffType).optional(),
  employmentType: z.enum(EmploymentType).optional(),
  isActive: activeFilter.transform((value) => value === 'true').optional(),
});

export type CreateStaffInput = z.infer<typeof createStaffBody>;
export type UpdateStaffInput = z.infer<typeof updateStaffBody>;
export type UpdateOwnStaffInput = z.infer<typeof updateOwnStaffBody>;
export type StaffStatusInput = z.infer<typeof setStaffStatusBody>;
export type GuideLoginInput = z.infer<typeof guideLoginBody>;
export type AvailabilityInput = z.infer<typeof availabilityBody>;
export type ListStaffInput = z.infer<typeof listStaffQuery>;
