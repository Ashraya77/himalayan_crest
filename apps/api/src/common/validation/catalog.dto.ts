import { z } from 'zod';

export const slugInput = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/\s+/g, '-'))
  .pipe(
    z
      .string()
      .max(180)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Use letters, digits and single hyphens.',
      ),
  );

export const imageUrlInput = z
  .url({ protocol: /^https?$/ })
  .max(2048)
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return !url.username && !url.password;
  }, 'Image URLs cannot include credentials.');

export const paginationFields = {
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().min(1).max(200).optional(),
};

export const booleanQuery = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');
