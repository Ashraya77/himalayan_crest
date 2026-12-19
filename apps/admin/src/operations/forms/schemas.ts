import { z } from "zod";
import { InquiriesControllerCreateBodySource } from "../generated/admin.ts";

const name = z.string().trim().min(1, "Enter a name.").max(200);
const day = z.iso
  .date()
  .refine((date) => date >= "1000-01-01", "Date is out of range.");
const optionalDay = z.union([z.literal(""), day]);
const phone = z
  .string()
  .trim()
  .max(32)
  .refine(
    (value) =>
      !value ||
      (/^\+?[0-9().\s-]+$/.test(value) &&
        /^\d{7,15}$/.test(value.replace(/\D/g, ""))),
    "Enter a phone number with 7 to 15 digits.",
  );

export const inquirySchema = z
  .object({
    fullName: name,
    email: z
      .string()
      .trim()
      .max(254)
      .refine(
        (value) => !value || z.email().safeParse(value).success,
        "Enter a valid email address.",
      ),
    phone,
    packageId: z.union([z.literal(""), z.uuid()]),
    preferredStartDate: optionalDay,
    preferredEndDate: optionalDay,
    groupSize: z
      .string()
      .refine(
        (value) =>
          !value ||
          (/^\d+$/.test(value) && +value >= 1 && +value <= 2147483647),
        "Enter a whole number between 1 and 2,147,483,647.",
      ),
    source: z.enum(InquiriesControllerCreateBodySource),
    status: z.string(),
    nextFollowUpAt: z.union([
      z.literal(""),
      z.iso.datetime({ local: true, precision: -1 }),
    ]),
    notes: z.string().trim().max(5000),
  })
  .refine(({ email, phone }) => !!(email || phone), {
    path: ["email"],
    message: "Enter an email address or phone number.",
  })
  .refine(
    ({ preferredStartDate: start, preferredEndDate: end }) =>
      !start || !end || end >= start,
    {
      path: ["preferredEndDate"],
      message: "The preferred end date must be on or after the start date.",
    },
  );

export type InquiryFields = z.infer<typeof inquirySchema>;
export const travelerSchema = z.object({ fullName: name });
export const availabilitySchema = z
  .object({
    startDate: day,
    endDate: day,
    reason: z.string().trim().max(500),
  })
  .refine(({ startDate, endDate }) => endDate >= startDate, {
    path: ["endDate"],
    message: "The end date must be on or after the start date.",
  });

export const conversionSchema = z
  .object({
    packageId: z.uuid("Select a trek package."),
    startDate: day,
    endDate: day,
    groupSize: z
      .string()
      .refine(
        (value) => /^\d+$/.test(value) && +value >= 1 && +value <= 2147483647,
        "Enter a whole number between 1 and 2,147,483,647.",
      ),
    totalAmount: z
      .string()
      .trim()
      .regex(
        /^\d{1,10}(\.\d{1,4})?$/,
        "Enter an amount with up to four decimal places.",
      ),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Enter a three-letter currency code."),
  })
  .refine(({ startDate, endDate }) => endDate >= startDate, {
    path: ["endDate"],
    message: "The end date must be on or after the start date.",
  });
