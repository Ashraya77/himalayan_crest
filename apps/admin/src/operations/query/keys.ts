import type { Page } from "../model.ts";
export type Section = Exclude<Page, "Overview">;
export type ListParams = {
  limit: number;
  offset: number;
  filter: string;
  search: string;
};
// The API owns ordering. Never send unsupported sort parameters to strict DTOs.
function order(page: Section, filter: string) {
  if (page === "Departures") return "startDate:asc";
  if (page === "Team") return "fullName:asc";
  if (filter === "scheduled" || filter === "overdue")
    return "nextFollowUpAt:asc";
  return "createdAt:desc";
}
export const keys = {
  session: ["session"] as const,
  lists: (page: Section) => [page, "list"] as const,
  list: (page: Section, params: ListParams) =>
    [page, "list", { ...params, sort: order(page, params.filter) }] as const,
  inquiry: (id: string) => ["Inquiries", "detail", id] as const,
  booking: (id: string) => ["Bookings", "detail", id] as const,
  travelers: (id: string) => ["Bookings", "travelers", id] as const,
  finance: (id: string) => ["Finance", "summary", id] as const,
  customer: (id: string) => ["Customers", id] as const,
  availability: (id: string) => ["Team", "availability", id] as const,
  trip: (id: string) => ["Departures", "detail", id] as const,
  linked: (id: string) => ["Departures", "bookings", id] as const,
  packages: (offset: number) =>
    ["Packages", "list", { offset, limit: 50 }] as const,
  sales: ["Overview", "sales"] as const,
  calendar: (from: string, to: string, offset: number) =>
    ["Departures", "calendar", { from, to, offset }] as const,
  operations: ["Overview", "operations", { limit: 1 }] as const,
};
