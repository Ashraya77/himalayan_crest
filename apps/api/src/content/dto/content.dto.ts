import { z } from 'zod';
import {
  booleanQuery,
  imageUrlInput,
  paginationFields,
  slugInput,
} from '../../common/validation/catalog.dto.js';
import {
  nationalityInput,
  phoneInput,
} from '../../common/validation/reservation.dto.js';
import { PublicationStatus } from '../../generated/prisma/enums.js';

const plain = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine(
      (text) => !/[<>]/.test(text) && !text.includes('\0'),
      'Supply plain text without HTML.',
    );
const optional = (max: number) => plain(max).nullable().optional();
const uuid = z.uuid().nullable().optional();
const order = z.number().int().min(0).max(2147483647).optional();
const patch = <T extends z.ZodRawShape>(shape: T) =>
  z
    .strictObject(shape)
    .partial()
    .refine((row) => Object.keys(row).length > 0, 'Provide an update.');

const blog = {
  title: plain(200),
  slug: slugInput,
  excerpt: plain(500),
  content: plain(40000),
  coverMediaId: uuid,
  authorName: optional(200),
  tags: z.array(plain(50)).max(20).optional(),
  isFeatured: z.boolean().optional(),
  metaTitle: optional(200),
  metaDescription: optional(500),
};
const testimonial = {
  customerName: plain(200),
  country: nationalityInput.nullable().optional(),
  packageId: uuid,
  mediaId: uuid,
  rating: z.number().int().min(1).max(5),
  review: plain(5000),
  source: optional(200),
  sourceUrl: imageUrlInput.nullable().optional(),
  isPublished: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: order,
};
const faq = {
  packageId: uuid,
  question: plain(300),
  answer: plain(5000),
  category: optional(100),
  sortOrder: order,
  isActive: z.boolean().optional(),
};
export const createBlog = z.strictObject(blog);
export const editBlog = patch(blog);
export const createTestimonial = z.strictObject(testimonial);
export const editTestimonial = patch(testimonial);
export const createFaq = z.strictObject(faq);
export const editFaq = patch(faq);
export const publicationBody = z.strictObject({
  status: z.enum(PublicationStatus),
});
export const orderBody = z.strictObject({
  ids: z
    .array(z.uuid())
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, 'IDs must be unique.'),
});
export const page = z.strictObject(paginationFields);
export const blogQuery = page.extend({
  status: z.enum(PublicationStatus).optional(),
});
export const testimonialsQuery = page.extend({
  packageId: z.uuid().optional(),
  featured: booleanQuery.optional(),
});
export const faqsQuery = page.extend({
  packageId: z.uuid().optional(),
  general: booleanQuery.optional(),
});
export const businessBody = z
  .strictObject({
    name: plain(200),
    description: optional(500),
    email: z.email().max(254).nullable().optional(),
    phones: z.array(phoneInput).max(10).default([]),
    whatsapp: phoneInput.nullable().optional(),
    address: optional(500),
    socialLinks: z
      .array(z.strictObject({ platform: plain(50), url: imageUrlInput }))
      .max(20)
      .default([]),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
  })
  .refine(
    (row) => (row.latitude == null) === (row.longitude == null),
    'Provide both office coordinates.',
  );
