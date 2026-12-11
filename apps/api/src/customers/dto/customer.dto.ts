import { z } from 'zod';
import {
  booleanQuery,
  paginationFields,
} from '../../common/validation/catalog.dto.js';
import {
  contactFields,
  hasContact,
  nationalityInput,
  noteInput,
} from '../../common/validation/reservation.dto.js';

const customerFields = z.strictObject({
  ...contactFields,
  nationality: nationalityInput.nullable().optional(),
  preferredLanguage: z.string().trim().min(1).max(100).nullable().optional(),
  notes: noteInput,
});

export const createCustomerBody = customerFields.refine(
  hasContact,
  'Provide an email address or phone number.',
);
export const updateCustomerBody = customerFields
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');
export const customerStatusBody = z.strictObject({ isActive: z.boolean() });
export const customerListQuery = z.strictObject({
  ...paginationFields,
  isActive: booleanQuery.optional(),
});
export const customerHistoryQuery = z.strictObject({
  offset: paginationFields.offset,
  limit: paginationFields.limit,
});

export type CreateCustomerInput = z.infer<typeof createCustomerBody>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerBody>;
export type CustomerListInput = z.infer<typeof customerListQuery>;
export type CustomerHistoryInput = z.infer<typeof customerHistoryQuery>;
