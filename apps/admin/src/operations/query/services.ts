import { request, RequestError } from "../api.ts";
import type {
  Booking,
  Departure,
  Inquiry,
  List,
  Member,
  Operations,
} from "../model.ts";
import type { ListParams, Section } from "./keys.ts";

export type User = {
  id: string;
  role: string;
  name?: string;
  email: string;
  mustChangePassword?: boolean;
};
export type DirectoryData = {
  Inquiries: { inquiries: Inquiry[] };
  Bookings: { bookings: Booking[] };
  Departures: { trips: Departure[] };
  Team: { staff: Member[] };
};
export type Traveler = { id: string; fullName: string };
export type Period = {
  id: string;
  startDate: string;
  endDate: string;
  reason: string | null;
};
type Customer = {
  fullName: string;
  email: string | null;
  phone: string | null;
};
type Balance = {
  currency: string;
  paymentStatus: string;
  netReceived: string;
  outstandingBalance: string;
};
type TripDetail = {
  trip: Departure & { capacity: number };
  totalBookedTravelers: number;
  assignedStaffCount: number;
};
const routes = {
  Inquiries: "admin/inquiries",
  Bookings: "admin/bookings",
  Departures: "admin/trips",
  Team: "staff",
};
export function listPath(
  page: Section,
  { limit, offset, filter, search }: ListParams,
) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (filter === "upcoming") params.set("period", filter);
  else if (["open", "overdue", "scheduled"].includes(filter))
    params.set("queue", filter);
  else if (filter) {
    if (page === "Team") params.set("isActive", String(filter === "ACTIVE"));
    else params.set("status", filter);
  }
  if (search) params.set("search", search);
  return routes[page] + "?" + params;
}
const get = <T>(path: string, signal: AbortSignal) =>
  request<T>(path, "GET", undefined, signal);
export const api = {
  async session(signal: AbortSignal) {
    try {
      const result = await get<{ user: User } | null>(
        "auth/get-session",
        signal,
      );
      if (!result?.user) return null;
      // Never retain Better Auth's session token or the full user object.
      const { id, role, name, email, mustChangePassword } = result.user;
      return { id, role, name, email, mustChangePassword };
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) return null;
      throw error;
    }
  },
  list: <S extends Section>(page: S, params: ListParams, signal: AbortSignal) =>
    get<List<DirectoryData[S]>>(listPath(page, params), signal),
  inquiry: (id: string, s: AbortSignal) =>
    get<{ inquiry: Inquiry }>("admin/inquiries/" + id, s),
  packages: (offset: number, s: AbortSignal) =>
    get<List<{ packages: { id: string; title: string }[] }>>(
      "admin/packages?limit=50&offset=" + offset,
      s,
    ),
  operations: (s: AbortSignal) =>
    get<Operations>("admin/reports/operations?limit=1", s),
  trip: (id: string, s: AbortSignal) => get<TripDetail>("admin/trips/" + id, s),
  linked: (id: string, s: AbortSignal) =>
    get<{ bookings: Booking[] }>("admin/trips/" + id + "/bookings", s),
  booking: (id: string, s: AbortSignal) =>
    get<{ booking: Booking }>("admin/bookings/" + id, s),
  travelers: (id: string, s: AbortSignal) =>
    get<{ travelers: Traveler[] }>("admin/bookings/" + id + "/travelers", s),
  customer: (id: string, s: AbortSignal) =>
    get<{ customer: Customer }>("admin/customers/" + id, s),
  finance: (id: string, s: AbortSignal) =>
    get<Balance>("admin/finance/bookings/" + id + "/summary", s),
  availability: (id: string, s: AbortSignal) =>
    get<{ availability: Period[] }>("staff/" + id + "/availability", s),
  saveInquiry: ({
    id,
    body,
  }: {
    id?: string;
    body: Partial<Inquiry> & { expectedUpdatedAt?: string };
  }) =>
    request<{ inquiry: Inquiry }>(
      id ? "admin/inquiries/" + id : "admin/inquiries",
      id ? "PATCH" : "POST",
      body,
    ),
  confirm: (booking: Booking) =>
    request<{ booking: Booking }>(
      "admin/bookings/" + booking.id + "/confirm",
      "POST",
      { expectedUpdatedAt: booking.updatedAt },
    ),
  traveler: (
    bookingId: string,
    input: { id?: string; fullName: string } | { id: string; remove: true },
  ) => {
    const base = "admin/bookings/" + bookingId + "/travelers";
    if ("remove" in input)
      return request<void>(base + "/" + input.id, "DELETE");
    return request<{ traveler: Traveler }>(
      input.id ? base + "/" + input.id : base,
      input.id ? "PATCH" : "POST",
      { fullName: input.fullName },
    );
  },
  period: (staffId: string, input: Omit<Period, "id"> | { remove: string }) => {
    const base = "staff/" + staffId + "/availability";
    return "remove" in input
      ? request<void>(base + "/" + input.remove, "DELETE")
      : request<{ period: Period }>(base, "POST", input);
  },
};
