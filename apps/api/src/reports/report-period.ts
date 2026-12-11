import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import {
  calendarDateInput,
  dateOnly,
} from '../common/validation/reservation.dto.js';
import { nepalDate } from '../staff/staff-scheduling.js';

export const reportQuery = z.strictObject({
  from: calendarDateInput.optional(),
  to: calendarDateInput.optional(),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export type ReportQuery = z.infer<typeof reportQuery>;
export const dayMs = 86_400_000;
export const localToday = () => new Date(nepalDate() + 'T00:00:00.000Z');

export function reportPeriod(
  input: Pick<ReportQuery, 'from' | 'to'>,
  future = false,
) {
  const today = localToday();
  const from =
    input.from ??
    (input.to
      ? new Date(input.to.valueOf() - 29 * dayMs)
      : future
        ? today
        : new Date(today.valueOf() - 29 * dayMs));
  const to =
    input.to ??
    (input.from
      ? new Date(input.from.valueOf() + 29 * dayMs)
      : future
        ? new Date(today.valueOf() + 29 * dayMs)
        : today);
  if (from > to || to.valueOf() - from.valueOf() >= 366 * dayMs) {
    throw new BadRequestException(
      'Use an inclusive date range of at most 366 calendar days.',
    );
  }
  const start = dateOnly(from);
  const end = dateOnly(to);
  const utcStart = new Date(start + 'T00:00:00+05:45');
  const utcEnd = new Date(new Date(end + 'T00:00:00+05:45').valueOf() + dayMs);
  return {
    labels: { from: start, to: end, timezone: 'Asia/Kathmandu' },
    calendar: { gte: from, lte: to },
    timestamp: { gte: utcStart, lt: utcEnd },
  };
}
