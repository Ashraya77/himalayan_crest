import { catalogImageUrl } from '../../media/media-reference.js';
import { z } from 'zod';
import { decimalInput } from '../../common/validation/money.dto.js';
import {
  nonNegativeInteger,
  place,
  positiveInteger,
  textList,
} from './package.dto.js';

const dayFields = {
  dayNumber: positiveInteger,
  title: place,
  description: z.string().trim().min(1).max(10000),
  startingLocation: place.nullable().optional(),
  endingLocation: place.nullable().optional(),
  altitudeMeters: nonNegativeInteger.nullable().optional(),
  walkingDurationMinutes: nonNegativeInteger.nullable().optional(),
  distanceKm: decimalInput(/^\d{1,7}(\.\d{1,3})?$/)
    .nullable()
    .optional(),
  accommodation: z.string().trim().max(500).nullable().optional(),
  meals: textList,
};

export const createDayBody = z.strictObject({
  ...dayFields,
  meals: textList.default([]),
});
export const updateDayBody = z
  .strictObject(dayFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export const replacementItineraryBody = z.strictObject({
  days: z
    .array(createDayBody)
    .refine(
      (days) => new Set(days.map((day) => day.dayNumber)).size === days.length,
      'Day numbers must be unique.',
    ),
});

export const reorderBody = z.strictObject({
  ids: z
    .array(z.uuid())
    .refine((ids) => new Set(ids).size === ids.length, 'IDs must be unique.'),
});

export const createImageBody = z.strictObject({
  imageUrl: catalogImageUrl,
  altText: z.string().trim().max(250).nullable().optional(),
  caption: z.string().trim().max(500).nullable().optional(),
});

export const updateImageBody = createImageBody
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export type CreateDayInput = z.infer<typeof createDayBody>;
export type UpdateDayInput = z.infer<typeof updateDayBody>;
export type ReplaceItineraryInput = z.infer<typeof replacementItineraryBody>;
export type ReorderInput = z.infer<typeof reorderBody>;
export type CreateImageInput = z.infer<typeof createImageBody>;
export type UpdateImageInput = z.infer<typeof updateImageBody>;
