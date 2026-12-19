import { createParser, parseAsStringLiteral, useQueryStates } from "nuqs";
import { pages } from "./model";

export const directoryFilters = {
  Inquiries: [
    "open",
    "overdue",
    "scheduled",
    "NEW",
    "CONTACTED",
    "NEGOTIATING",
    "LOST",
    "CLOSED",
    "CONVERTED",
  ],
  Bookings: ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"],
  Departures: [
    "upcoming",
    "PLANNED",
    "CONFIRMED",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ],
  Team: ["ACTIVE", "INACTIVE"],
} satisfies Record<Exclude<(typeof pages)[number], "Overview">, string[]>;

export const pageSizes = [15, 30, 50];
export const navigation = {
  view: parseAsStringLiteral(pages).withDefault("Overview"),
  filter: parseAsStringLiteral([
    "",
    ...new Set(Object.values(directoryFilters).flat()),
  ]).withDefault(""),
  offset: createParser({
    parse: (value) =>
      /^\d+$/.test(value) && Number(value) <= 1_000_000 ? Number(value) : null,
    serialize: String,
  }).withDefault(0),
  mode: parseAsStringLiteral(["list", "calendar"] as const).withDefault("list"),
  size: createParser({
    parse: (value) =>
      pageSizes.includes(Number(value)) ? Number(value) : null,
    serialize: String,
  }).withDefault(15),
};
export function useNavigation() {
  return useQueryStates(navigation, { history: "push", shallow: true });
}
