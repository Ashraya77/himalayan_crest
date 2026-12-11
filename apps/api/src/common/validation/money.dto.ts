import { z } from 'zod';
import { isoCurrencies } from './iso-currencies.js';

export const currencyInput = z
  .string()
  .trim()
  .toUpperCase()
  .length(3)
  .refine(
    (code) => isoCurrencies.has(code),
    'Use a current ISO 4217 currency code.',
  );

export function decimalInput(pattern: RegExp) {
  return z
    .union([
      z.string().regex(pattern),
      z
        .number()
        .min(0)
        .refine((value) => pattern.test(String(value))),
    ])
    .transform((value) => String(value));
}

export const monetaryAmount = decimalInput(/^\d{1,10}(\.\d{1,4})?$/);
