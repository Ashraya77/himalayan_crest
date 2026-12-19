import { z } from 'zod';

// Public subset of apps/api/src/inquiries/dto/inquiry.dto.ts. No published package
// UUIDs are present in the web catalogue, so route details travel in the message.
export const fullName = z.string().trim().min(1, 'Please enter your name.').max(200);
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const phone = z
  .string()
  .trim()
  .max(32)
  .regex(/^\+?[0-9().\s-]+$/)
  .refine((value) => /^\d{7,15}$/.test(value.replace(/\D/g, '')));
export const groupSize = z.number().int().min(1).max(2147483647);

export const inquiry = z
  .strictObject({
    fullName,
    email: email.optional(),
    phone: phone.optional(),
    groupSize: groupSize.optional(),
    message: z.string().trim().min(1).max(5000),
  })
  .refine((value) => Boolean(value.email || value.phone));
