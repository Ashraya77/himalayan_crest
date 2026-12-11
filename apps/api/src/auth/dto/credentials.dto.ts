import { z } from 'zod';

export const emailInput = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));
export const passwordInput = z.string().min(8).max(128);
export const fullNameInput = z.string().trim().min(1).max(200);
