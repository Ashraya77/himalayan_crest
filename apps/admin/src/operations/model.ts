export const sources = [
  "WEBSITE",
  "WHATSAPP",
  "EMAIL",
  "PHONE",
  "TRIPADVISOR",
  "SOCIAL_MEDIA",
  "REFERRAL",
  "WALK_IN",
  "OTHER",
] as const;
export const transitions: Record<string, string[]> = {
  NEW: ["CONTACTED", "NEGOTIATING", "CLOSED", "LOST"],
  CONTACTED: ["NEGOTIATING", "CLOSED", "LOST"],
  NEGOTIATING: ["CONTACTED", "CLOSED", "LOST"],
  LOST: ["NEW"],
  CLOSED: ["NEW"],
  CONVERTED: [],
};
export type Inquiry = {
  updatedAt: string;
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  status: string;
  source: string;
  packageId: string | null;
  preferredStartDate: string | null;
  preferredEndDate: string | null;
  nextFollowUpAt: string | null;
  groupSize: number | null;
  notes: string | null;
  message: string | null;
};
export type Departure = {
  id: string;
  title: string;
  reference: string;
  startDate: string;
  endDate: string;
  status: string;
};
export type Booking = {
  updatedAt: string;
  id: string;
  customerId: string;
  bookingReference: string;
  packageTitleSnapshot: string;
  startDate: string;
  endDate: string;
  groupSize: number;
  currency: string;
  totalAmount: string;
  status: string;
  tripId: string | null;
};
export type Member = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  type: string;
  isActive: boolean;
  employmentType: string;
  languages: string[];
  yearsOfExperience: number | null;
};
export type List<T> = T & { total: number; offset: number; limit: number };
export type Operations = {
  activeTrips: number;
  departureTotal: number;
  departures: Departure[];
  readiness: { tripId: string; ready: boolean }[];
};
export type Panel =
  | { kind: "Inquiry"; id?: string }
  | { kind: "Departure"; id: string }
  | { kind: "Booking"; item: Booking }
  | { kind: "Staff"; item: Member }
  | { kind: "Menu" };
export const pages = [
  "Overview",
  "Inquiries",
  "Bookings",
  "Departures",
  "Team",
] as const;
export type Page = (typeof pages)[number];
export function label(s: string) {
  return s === "WHATSAPP"
    ? "WhatsApp"
    : s === "TRIPADVISOR"
      ? "Tripadvisor"
      : s
          .replaceAll("_", " ")
          .toLowerCase()
          .replace(/^\w/, (ch) => ch.toUpperCase());
}
export const nepal = "Asia/Kathmandu";
export function date(value: string, full = false) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(full ? ({ year: "numeric", weekday: "short" } as const) : {}),
    timeZone: nepal,
  }).format(new Date(value));
}
export function localInput(iso?: string | null) {
  if (!iso) return "";
  // The API stores absolute instants. datetime-local must display Nepal time on every device.
  return new Date(Date.parse(iso) + 345 * 60_000).toISOString().slice(0, 16);
}
export function followUp(value: string) {
  return value ? new Date(value + ":00+05:45").toISOString() : null;
}
export function changes(fields: FormData, item?: Inquiry) {
  const read = (name: string) => String(fields.get(name) ?? "").trim();
  const due = read("nextFollowUpAt");
  const values = {
    preferredStartDate: read("preferredStartDate") || null,
    preferredEndDate: read("preferredEndDate") || null,
    fullName: read("fullName"),
    phone: read("phone") || null,
    email: read("email") || null,
    notes: read("notes") || null,
    packageId: fields.has("packageId")
      ? read("packageId") || null
      : (item?.packageId ?? null),
    groupSize: read("groupSize") ? Number(read("groupSize")) : null,
    nextFollowUpAt:
      item && due === localInput(item.nextFollowUpAt)
        ? item.nextFollowUpAt
        : followUp(due),
  };
  if (
    values.preferredStartDate &&
    values.preferredEndDate &&
    values.preferredEndDate < values.preferredStartDate
  )
    throw Error("The preferred end date must be on or after the start date.");
  if (!values.fullName || !(values.phone || values.email))
    throw Error("Enter a name and at least one contact method.");
  if (
    values.phone &&
    (!/^\+?[0-9().\s-]+$/.test(values.phone) ||
      !/^\d{7,15}$/.test(values.phone.replace(/\D/g, "")))
  )
    throw Error("Enter a phone number with 7 to 15 digits.");
  if (!item) return { ...values, source: read("source") };
  return Object.fromEntries(
    Object.entries(values).filter(
      ([k, v]) => v !== item[k as keyof typeof values],
    ),
  );
}
