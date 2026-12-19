import {
  bookingsControllerConfirm,
  bookingsControllerGet,
  bookingsControllerList,
  bookingsControllerListTravelers,
  bookingsControllerAddTraveler,
  bookingsControllerUpdateTraveler,
  bookingsControllerRemoveTraveler,
  BookingsControllerListStatus,
  customersControllerGet,
  financeControllerBookingSummary,
  inquiriesControllerCreate,
  inquiriesControllerConvert,
  inquiriesControllerGet,
  inquiriesControllerList,
  inquiriesControllerUpdate,
  InquiriesControllerListQueue,
  InquiriesControllerListStatus,
  packagesControllerList,
  reportsControllerOperations,
  reportsControllerSales,
  staffControllerAddAvailability,
  staffControllerList,
  staffControllerListAvailability,
  staffControllerRemoveAvailability,
  tripsControllerGet,
  tripsControllerList,
  tripsControllerListBookings,
  TripsControllerListPeriod,
  TripsControllerListStatus,
  type InquiriesControllerCreateBody,
  type InquiriesControllerConvertBody,
  type InquiriesControllerUpdateBody,
  type StaffControllerAddAvailabilityBody,
} from "../generated/admin.ts";
import type {
  Booking,
  Departure,
  Inquiry,
  List,
  Member,
  Operations,
} from "../model.ts";
import type { ListParams, Section } from "./keys.ts";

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
type SalesReport = {
  period: { from: string; to: string };
  trends: { day: string; inquiries: number; bookings: number }[];
  bookingVolume: number;
  inquiryVolume: number;
  inquiryConversionPercent: string | null;
};

type InquiryWrite =
  | { id?: undefined; body: InquiriesControllerCreateBody }
  | { id: string; body: InquiriesControllerUpdateBody };

// The Nest document omits response schemas. These are the existing admin
// projections of the controller payloads. Generated functions return unknown.
const payload = <T>(response: Promise<unknown>) => response as Promise<T>;

function option<T extends string>(values: Record<string, T>, value: string) {
  return Object.values(values).find((candidate) => candidate === value);
}

const list: {
  [S in Section]: (
    params: ListParams,
    signal: AbortSignal,
  ) => Promise<List<DirectoryData[S]>>;
} = {
  Inquiries: ({ filter, search, ...page }, signal) =>
    payload(
      inquiriesControllerList(
        {
          ...page,
          search: search || undefined,
          queue: option(InquiriesControllerListQueue, filter),
          status: option(InquiriesControllerListStatus, filter),
        },
        { signal },
      ),
    ),
  Bookings: ({ filter, search, ...page }, signal) =>
    payload(
      bookingsControllerList(
        {
          ...page,
          search: search || undefined,
          status: option(BookingsControllerListStatus, filter),
        },
        { signal },
      ),
    ),
  Departures: ({ filter, search, ...page }, signal) =>
    payload(
      tripsControllerList(
        {
          ...page,
          search: search || undefined,
          period: option(TripsControllerListPeriod, filter),
          status: option(TripsControllerListStatus, filter),
        },
        { signal },
      ),
    ),
  Team: ({ filter, search, ...page }, signal) =>
    payload(
      staffControllerList(
        {
          ...page,
          search: search || undefined,
          isActive: filter ? filter === "ACTIVE" : undefined,
        },
        { signal },
      ),
    ),
};

export const api = {
  list: <S extends Section>(page: S, params: ListParams, signal: AbortSignal) =>
    list[page](params, signal),
  inquiry: (id: string, signal: AbortSignal) =>
    payload<{ inquiry: Inquiry }>(inquiriesControllerGet(id, { signal })),
  packages: (offset: number, signal: AbortSignal) =>
    payload<List<{ packages: { id: string; title: string }[] }>>(
      packagesControllerList({ limit: 50, offset }, { signal }),
    ),
  operations: (signal: AbortSignal) =>
    payload<Operations>(reportsControllerOperations({ limit: 1 }, { signal })),
  sales: (signal: AbortSignal) =>
    payload<SalesReport>(reportsControllerSales(undefined, { signal })),
  calendar: (from: string, to: string, offset: number, signal: AbortSignal) =>
    payload<List<{ trips: Departure[] }>>(
      tripsControllerList({ from, to, offset, limit: 50 }, { signal }),
    ),
  trip: (id: string, signal: AbortSignal) =>
    payload<TripDetail>(tripsControllerGet(id, { signal })),
  linked: (id: string, signal: AbortSignal) =>
    payload<{ bookings: Booking[] }>(
      tripsControllerListBookings(id, { signal }),
    ),
  booking: (id: string, signal: AbortSignal) =>
    payload<{ booking: Booking }>(bookingsControllerGet(id, { signal })),
  travelers: (id: string, signal: AbortSignal) =>
    payload<{ travelers: Traveler[] }>(
      bookingsControllerListTravelers(id, { signal }),
    ),
  customer: (id: string, signal: AbortSignal) =>
    payload<{ customer: Customer }>(customersControllerGet(id, { signal })),
  finance: (id: string, signal: AbortSignal) =>
    payload<Balance>(financeControllerBookingSummary(id, { signal })),
  availability: (id: string, signal: AbortSignal) =>
    payload<{ availability: Period[] }>(
      staffControllerListAvailability(id, { signal }),
    ),
  saveInquiry: (input: InquiryWrite) =>
    payload<{ inquiry: Inquiry }>(
      input.id === undefined
        ? inquiriesControllerCreate(input.body)
        : inquiriesControllerUpdate(input.id, input.body),
    ),
  convertInquiry: ({
    id,
    body,
  }: {
    id: string;
    body: InquiriesControllerConvertBody;
  }) => payload<{ booking: Booking }>(inquiriesControllerConvert(id, body)),
  confirm: (booking: Booking) =>
    payload<{ booking: Booking }>(
      bookingsControllerConfirm(booking.id, {
        expectedUpdatedAt: booking.updatedAt,
      }),
    ),
  traveler: async (
    bookingId: string,
    input: { id?: string; fullName: string } | { id: string; remove: true },
  ) => {
    if ("remove" in input) {
      await bookingsControllerRemoveTraveler(bookingId, input.id);
      return;
    }
    const body = { fullName: input.fullName };
    if (input.id)
      await bookingsControllerUpdateTraveler(bookingId, input.id, body);
    else await bookingsControllerAddTraveler(bookingId, body);
  },
  period: async (
    staffId: string,
    input: StaffControllerAddAvailabilityBody | { remove: string },
  ) => {
    if ("remove" in input)
      await staffControllerRemoveAvailability(staffId, input.remove);
    else await staffControllerAddAvailability(staffId, input);
  },
};
