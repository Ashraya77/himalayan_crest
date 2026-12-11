import { catalogImageUrl } from '../../media/media-reference.js';
import { z } from 'zod';
import {
  booleanQuery,
  paginationFields,
  slugInput,
} from '../../common/validation/catalog.dto.js';

export const createDestinationBody = z.strictObject({
  name: z.string().trim().min(1).max(200),
  slug: slugInput,
  description: z.string().trim().max(10000).nullable().optional(),
  coverImageUrl: catalogImageUrl.nullable().optional(),
});

export const updateDestinationBody = createDestinationBody
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export const destinationStatusBody = z.strictObject({ isActive: z.boolean() });

export const publicDestinationsQuery = z.strictObject({
  ...paginationFields,
  sortBy: z.enum(['name', 'createdAt']).default('name'),
  direction: z.enum(['asc', 'desc']).default('asc'),
});

export const adminDestinationsQuery = publicDestinationsQuery.extend({
  isActive: booleanQuery.optional(),
});

export type CreateDestinationInput = z.infer<typeof createDestinationBody>;
export type UpdateDestinationInput = z.infer<typeof updateDestinationBody>;
export type DestinationStatusInput = z.infer<typeof destinationStatusBody>;
export type ListDestinationsInput = z.infer<typeof adminDestinationsQuery>;
