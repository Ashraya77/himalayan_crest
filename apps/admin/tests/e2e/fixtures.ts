import { test as base, expect } from "@playwright/test";

const packageId = "b98fd2ac-2765-4df9-9c94-75d5cc9fc479";
const packageTitle = "Ridge trek";
const created = "2026-12-20T00:00:00.000Z";
const start = "2027-04-11";
const end = "2027-04-14";
const seededInquiry = {
  id: "lead",
  updatedAt: created,
  fullName: "First visitor",
  email: "visitor@example.test",
  phone: null,
  status: "NEW",
  source: "EMAIL",
  packageId,
  preferredStartDate: start,
  preferredEndDate: end,
  groupSize: 2,
  notes: null,
  message: null,
  nextFollowUpAt: null,
  quotedAmount: "800",
  quotedCurrency: "USD",
};
const seededBooking = {
  id: "booking",
  updatedAt: created,
  bookingReference: "HC-001",
  packageTitleSnapshot: packageTitle,
  startDate: start,
  endDate: end,
  customerId: "customer",
  status: "PENDING",
  groupSize: 2,
  currency: "USD",
  totalAmount: "800",
  tripId: null,
};

type Harness = {
  role: string | null;
  businessReads: number;
  failure: boolean;
  methods: string[];
  calendarRequests: URLSearchParams[];
};

export const test = base.extend<{ api: Harness }>({
  api: async ({ page }, run) => {
    const state = {
      role: null,
      businessReads: 0,
      failure: false,
      methods: [] as string[],
      calendarRequests: [] as URLSearchParams[],
    } as Harness;
    let inquiries = [
      seededInquiry,
      ...Array.from({ length: 20 }, (_, i) => ({
        ...seededInquiry,
        id: `lead-${i}`,
        fullName: `Guest ${String(i + 1).padStart(2, "0")}`,
      })),
    ];
    let bookings = [seededBooking];
    let travelers = [{ id: "t1", fullName: "Traveler one" }];
    let periods: {
      id: string;
      startDate: string;
      endDate: string;
      reason: string;
    }[] = [];
    // Every versioned API request is intercepted. The fixture never falls through to a real API.
    await page.route("**/api/v1/**", async (route) => {
      const request = route.request();
      const { pathname, searchParams } = new URL(request.url());
      const path = pathname.slice("/api/v1".length);
      const method = request.method();
      const headers = {
        "access-control-allow-origin": "http://localhost:3191",
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "content-type",
        "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
      };
      const json = (data: unknown, status = 200) =>
        route.fulfill({ json: data, status, headers });
      const empty = () => route.fulfill({ status: 204, headers });
      if (method === "OPTIONS") return empty();
      if (path === "/auth/get-session")
        return json(
          state.role
            ? {
                user: {
                  id: state.role,
                  role: state.role,
                  name: "Test operator",
                  email: "operator@example.test",
                },
              }
            : null,
        );
      if (path === "/auth/sign-in/email") {
        state.role = "admin";
        return json({});
      }
      if (path === "/auth/sign-out") {
        state.role = null;
        return json({});
      }
      state.businessReads++;
      if (state.role !== "admin") return json({}, state.role ? 403 : 401);
      state.methods.push(method + " " + path);
      const offset = Number(searchParams.get("offset") ?? 0);
      const limit = Number(searchParams.get("limit") ?? 15);
      const pagination = <T>(key: string, rows: T[]) =>
        json({
          [key]: rows.slice(offset, offset + limit),
          total: rows.length,
          offset,
          limit,
        });
      const term = (searchParams.get("search") ?? "").toLowerCase();
      const status = searchParams.get("status");
      const body = request.postDataJSON() ?? {};
      if (path === "/admin/reports/operations")
        return json({
          activeTrips: 0,
          departureTotal: 0,
          departures: [],
          readiness: [],
        });
      if (path === "/admin/reports/sales")
        return json({
          period: { from: "2027-04-01", to: end },
          trends: [{ day: start, inquiries: 2, bookings: 1 }],
          bookingVolume: 1,
          inquiryVolume: 2,
          inquiryConversionPercent: "50",
        });
      if (path === "/admin/trips") {
        if (searchParams.has("from")) state.calendarRequests.push(searchParams);
        return pagination("trips", []);
      }
      if (path === "/admin/packages")
        return pagination("packages", [{ id: packageId, title: packageTitle }]);
      if (path === "/admin/inquiries" && method === "GET")
        return pagination(
          "inquiries",
          inquiries.filter(
            (row) =>
              row.fullName.toLowerCase().includes(term) &&
              (!status || row.status === status),
          ),
        );
      if (path === "/admin/inquiries" && method === "POST") {
        if (state.failure) {
          state.failure = false;
          return json(
            [{ field: "fullName", message: "Review the customer name." }],
            400,
          );
        }
        const inquiry = { ...seededInquiry, ...body, id: "created" };
        inquiries = [inquiry, ...inquiries];
        return json({ inquiry }, 201);
      }
      if (path.startsWith("/admin/inquiries/")) {
        const inquiry = inquiries.find((row) => row.id === path.split("/")[3]);
        if (!inquiry) return json({}, 404);
        if (path.endsWith("/convert")) {
          if (!["NEW", "CONTACTED", "NEGOTIATING"].includes(inquiry.status))
            return json({}, 409);
          Object.assign(inquiry, { status: "CONVERTED" });
          const booking = {
            ...seededBooking,
            ...body,
            id: "converted",
            bookingReference: "HC-002",
          };
          bookings = [booking, ...bookings];
          return json({ booking }, 201);
        }
        if (method === "PATCH") Object.assign(inquiry, body);
        return json({ inquiry });
      }
      if (path === "/admin/bookings")
        return pagination(
          "bookings",
          bookings.filter((row) => !status || row.status === status),
        );
      if (path === "/admin/bookings/booking")
        return json({ booking: bookings.find((row) => row.id === "booking") });
      if (path === "/admin/bookings/booking/confirm") {
        if (state.failure) {
          state.failure = false;
          return json({}, 409);
        }
        const booking = bookings.find((row) => row.id === "booking")!;
        booking.status = "CONFIRMED";
        return json({ booking });
      }
      if (path === "/admin/bookings/booking/travelers") {
        if (method === "POST")
          travelers = [...travelers, { id: "t2", fullName: body.fullName }];
        return json({ travelers });
      }
      if (path === "/staff")
        return pagination("staff", [
          {
            id: "staff",
            fullName: "Team member",
            type: "GUIDE",
            phone: "9800000000",
            employmentType: "PERMANENT",
            isActive: true,
            languages: ["Nepali"],
            email: null,
            yearsOfExperience: 6,
          },
        ]);
      if (path === "/staff/staff/availability") {
        if (method === "POST") {
          const period = { id: "p1", ...body };
          periods = [period];
          return json({ period }, 201);
        }
        return json({ availability: periods });
      }
      if (path === "/staff/staff/availability/p1" && method === "DELETE") {
        periods = [];
        return empty();
      }
      return json({ message: "Unhandled fixture path " + path }, 404);
    });
    await run(state);
  },
});

export { expect };
