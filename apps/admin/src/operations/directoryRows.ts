import type { Section } from "./query/keys";
import type { DirectoryData } from "./query/services";
import { date, label, localInput, type Panel } from "./model";

export type DirectoryRow = {
  name: string;
  context: string;
  schedule?: string;
  status: string;
  panel: Panel;
  id: string;
};

export function directoryRows(rows?: DirectoryData[Section]): DirectoryRow[] {
  if (!rows) return [];
  if ("inquiries" in rows)
    return rows.inquiries.map((row) => ({
      id: row.id,
      name: row.fullName,
      context: [row.email || row.phone, label(row.source)]
        .filter(Boolean)
        .join(" · "),
      schedule: row.nextFollowUpAt
        ? date(row.nextFollowUpAt, true) +
          " · " +
          localInput(row.nextFollowUpAt).slice(-5) +
          " NPT"
        : "—",
      status: row.status,
      panel: { kind: "Inquiry", id: row.id },
    }));
  if ("bookings" in rows)
    return rows.bookings.map((row) => ({
      id: row.id,
      name: row.packageTitleSnapshot,
      context: `${row.bookingReference} · ${row.groupSize} travelers`,
      schedule: date(row.startDate, true),
      status: row.status,
      panel: { kind: "Booking", item: row },
    }));
  if ("trips" in rows)
    return rows.trips.map((row) => ({
      id: row.id,
      name: row.title,
      context: row.reference,
      schedule: date(row.startDate, true) + " – " + date(row.endDate, true),
      status: row.status,
      panel: { kind: "Departure", id: row.id },
    }));
  return rows.staff.map((row) => ({
    id: row.id,
    name: row.fullName,
    context: label(row.type) + " · " + row.phone,
    status: row.isActive ? "ACTIVE" : "INACTIVE",
    panel: { kind: "Staff", item: row },
  }));
}
