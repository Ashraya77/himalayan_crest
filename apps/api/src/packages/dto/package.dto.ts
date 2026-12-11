import { catalogImageUrl } from '../../media/media-reference.js';
import { z } from 'zod';
import {
  booleanQuery,
  paginationFields,
  slugInput,
} from '../../common/validation/catalog.dto.js';
import {
  Difficulty,
  PackageStatus,
  PackageType,
} from '../../generated/prisma/enums.js';
import {
  currencyInput,
  monetaryAmount,
} from '../../common/validation/money.dto.js';

export const positiveInteger = z.number().int().min(1).max(2147483647);
export const nonNegativeInteger = z.number().int().min(0).max(2147483647);
export const place = z.string().trim().min(1).max(200);
export const textList = z.array(z.string().trim().min(1).max(500)).max(200);

const months = z
  .array(z.number().int().min(1).max(12))
  .max(12)
  .refine(
    (values) => new Set(values).size === values.length,
    'Month numbers must be unique.',
  );

const packageFields = {
  destinationId: z.uuid(),
  title: place,
  slug: slugInput.refine(
    (slug) => slug !== 'featured',
    'The featured slug is reserved.',
  ),
  summary: z.string().trim().min(1).max(500),
  description: z.string().trim().min(1).max(50000),
  type: z.enum(PackageType),
  difficulty: z.enum(Difficulty),
  durationDays: positiveInteger,
  maxAltitudeMeters: nonNegativeInteger.nullable().optional(),
  startingPrice: monetaryAmount,
  currency: currencyInput,
  minGroupSize: positiveInteger.nullable().optional(),
  maxGroupSize: positiveInteger.nullable().optional(),
  startingLocation: place.nullable().optional(),
  endingLocation: place.nullable().optional(),
  accommodation: z.string().trim().max(5000).nullable().optional(),
  meals: z.string().trim().max(5000).nullable().optional(),
  transportation: z.string().trim().max(5000).nullable().optional(),
  bestMonths: months,
  highlights: textList,
  inclusions: textList,
  exclusions: textList,
  coverImageUrl: catalogImageUrl.nullable().optional(),
  metaTitle: place.nullable().optional(),
  metaDescription: z.string().trim().max(500).nullable().optional(),
};

export const createPackageBody = z.strictObject({
  ...packageFields,
  bestMonths: months.default([]),
  highlights: textList.default([]),
  inclusions: textList.default([]),
  exclusions: textList.default([]),
});

export const updatePackageBody = z
  .strictObject(packageFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Supply at least one field.');

export const packageStatusBody = z.strictObject({
  status: z.enum(PackageStatus),
});
export const packageFeaturedBody = z.strictObject({ isFeatured: z.boolean() });

const durationFilter = z.coerce
  .number()
  .int()
  .min(1)
  .max(2147483647)
  .optional();
const packageFilters = {
  ...paginationFields,
  type: z.enum(PackageType).optional(),
  difficulty: z.enum(Difficulty).optional(),
  minDurationDays: durationFilter,
  maxDurationDays: durationFilter,
  sortBy: z
    .enum(['title', 'durationDays', 'createdAt', 'publishedAt'])
    .optional(),
  direction: z.enum(['asc', 'desc']).default('desc'),
};

export const publicPackagesQuery = z.strictObject({
  ...packageFilters,
  destination: slugInput.optional(),
});
export const adminPackagesQuery = z.strictObject({
  ...packageFilters,
  destinationId: z.uuid().optional(),
  status: z.enum(PackageStatus).optional(),
  isFeatured: booleanQuery.optional(),
});

export type CreatePackageInput = z.infer<typeof createPackageBody>;
export type UpdatePackageInput = z.infer<typeof updatePackageBody>;
export type PublicPackagesInput = z.infer<typeof publicPackagesQuery>;
export type AdminPackagesInput = z.infer<typeof adminPackagesQuery>;
