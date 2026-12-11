import { z } from 'zod';
import { emailInput, fullNameInput, passwordInput } from './credentials.dto.js';

const phoneInput = z.string().trim().min(1).max(32).nullable();
export const targetBody = z.strictObject({ userId: z.uuid() });
export const createManagedAccountBody = z.strictObject({
  email: emailInput,
  fullName: fullNameInput,
  phone: phoneInput.optional(),
  password: passwordInput.optional(),
});
export const updateManagedAccountBody = targetBody
  .extend({
    fullName: fullNameInput.optional(),
    phone: phoneInput.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    ({ fullName, phone, isActive }) =>
      fullName !== undefined || phone !== undefined || isActive !== undefined,
  );

export const changePasswordBody = z.strictObject({
  currentPassword: passwordInput,
  newPassword: passwordInput,
});

export const listManagedAccountsQuery = z.object({
  offset: z.coerce.number().int().nonnegative().max(1_000_000).default(0),
});
