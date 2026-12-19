import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api } from "./services.ts";
import { keys, type ListParams, type Section } from "./keys.ts";

const listStaleTime: Record<Section, number> = {
  Inquiries: 60_000,
  Bookings: 30_000,
  Departures: 60_000,
  Team: 300_000,
};

export function listOptions<S extends Section>(
  page: S,
  params: Partial<ListParams> = {},
) {
  const input = { limit: 15, offset: 0, search: "", filter: "", ...params };
  return queryOptions({
    queryKey: keys.list(page, input),
    queryFn: ({ signal }) => api.list(page, input, signal),
    staleTime: listStaleTime[page],
    placeholderData: (previous, query) => {
      const prior = query?.queryKey[2];
      return query?.queryKey[0] === page &&
        prior?.filter === input.filter &&
        prior.search === input.search &&
        prior.limit === input.limit
        ? previous
        : undefined;
    },
  });
}

export const queries = {
  sales: queryOptions({
    queryKey: keys.sales,
    queryFn: ({ signal }) => api.sales(signal),
    staleTime: 300_000,
  }),
  calendar: (from: string, to: string, offset: number) =>
    queryOptions({
      queryKey: keys.calendar(from, to, offset),
      queryFn: ({ signal }) => api.calendar(from, to, offset, signal),
      enabled: !!from && !!to,
    }),
  operations: queryOptions({
    queryKey: keys.operations,
    queryFn: ({ signal }) => api.operations(signal),
  }),
  packages: (offset: number) =>
    queryOptions({
      queryKey: keys.packages(offset),
      queryFn: ({ signal }) => api.packages(offset, signal),
      staleTime: 600_000,
      gcTime: 900_000,
      placeholderData: keepPreviousData,
    }),
  inquiry: (id: string) =>
    queryOptions({
      queryKey: keys.inquiry(id),
      queryFn: ({ signal }) => api.inquiry(id, signal),
      staleTime: 30_000,
    }),
  booking: (id: string) =>
    queryOptions({
      queryKey: keys.booking(id),
      queryFn: ({ signal }) => api.booking(id, signal),
      staleTime: 30_000,
    }),
  trip: (id: string) =>
    queryOptions({
      queryKey: keys.trip(id),
      queryFn: ({ signal }) => api.trip(id, signal),
    }),
  linked: (id: string) =>
    queryOptions({
      queryKey: keys.linked(id),
      queryFn: ({ signal }) => api.linked(id, signal),
    }),
  travelers: (id: string) =>
    queryOptions({
      queryKey: keys.travelers(id),
      queryFn: ({ signal }) => api.travelers(id, signal),
    }),
  availability: (id: string) =>
    queryOptions({
      queryKey: keys.availability(id),
      queryFn: ({ signal }) => api.availability(id, signal),
    }),
  customer: (id: string) =>
    queryOptions({
      queryKey: keys.customer(id),
      queryFn: ({ signal }) => api.customer(id, signal),
      staleTime: 300_000,
    }),
  finance: (id: string) =>
    queryOptions({
      queryKey: keys.finance(id),
      queryFn: ({ signal }) => api.finance(id, signal),
      staleTime: 30_000,
    }),
};
