import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { emailInput, fullNameInput } from '../../auth/dto/credentials.dto.js';
import { isoCountries } from './iso-countries.js';

export const phoneInput = z
  .string()
  .trim()
  .max(32)
  .regex(/^\+?[0-9().\s-]+$/, 'Use a telephone number.')
  .refine(
    (number) => /^\d{7,15}$/.test(number.replace(/\D/g, '')),
    'Phone must contain 7 to 15 digits.',
  );

export const contactFields = {
  fullName: fullNameInput,
  email: emailInput.nullable().optional(),
  phone: phoneInput.nullable().optional(),
};

export const nationalityInput = z
  .string()
  .trim()
  .toUpperCase()
  .length(2)
  .refine(
    (code) => isoCountries.has(code),
    'Use an ISO 3166-1 alpha-2 country code.',
  );

export const calendarDateInput = z.iso
  .date()
  .refine((value) => value >= '1000-01-01', 'Date is out of range.')
  .transform((value) => new Date(value + 'T00:00:00.000Z'));

export const groupSizeInput = z.number().int().min(1).max(2147483647);
export const noteInput = z
  .string()
  .trim()
  .min(1)
  .max(5000)
  .nullable()
  .optional();

type Contact = { email?: string | null; phone?: string | null };

export function hasContact({ email, phone }: Contact): boolean {
  return Boolean(email || phone);
}

export function requireContact(contact: Contact) {
  if (!hasContact(contact))
    throw new BadRequestException('Provide an email address or phone number.');
}

export function checkDateRange(
  start: Date | null | undefined,
  end: Date | null | undefined,
) {
  if (start && end && start > end) {
    throw new BadRequestException(
      'End date must be on or after the start date.',
    );
  }
}

export function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}
