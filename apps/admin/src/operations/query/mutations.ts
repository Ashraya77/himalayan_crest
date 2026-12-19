import {
  mutationOptions,
  useMutation,
  useQueryClient,
  type QueryClient,
  type UseMutationOptions,
} from "@tanstack/react-query";
import { RequestError } from "../api.ts";
import { api, type Traveler } from "./services.ts";
import { keys } from "./keys.ts";

export const inquiryMutation = (client: QueryClient) =>
  mutationOptions({
    mutationFn: api.saveInquiry,
    onError: (error, { id }) => {
      if (id && error instanceof RequestError && error.status === 409) {
        // Preserve the open draft and fetch the current version when reopened.
        return client.invalidateQueries({
          queryKey: keys.inquiry(id),
          refetchType: "none",
        });
      }
    },
    onSuccess: async ({ inquiry }, input) => {
      const queryKey = keys.inquiry(inquiry.id);
      await client.cancelQueries({ queryKey });
      // Logout removes the in-flight mutation from this workspace client.
      if (!client.isMutating()) return;
      client.setQueryData(queryKey, { inquiry });
      await Promise.all([
        client.invalidateQueries({ queryKey: keys.lists("Inquiries") }),
        ...(!input.id || input.body.status
          ? [client.invalidateQueries({ queryKey: keys.sales })]
          : []),
      ]);
    },
  });

export const convertInquiryMutation = (client: QueryClient) =>
  mutationOptions({
    mutationFn: api.convertInquiry,
    onSuccess: async ({ booking }, { id }) => {
      if (!client.isMutating()) return;
      client.setQueryData(keys.booking(booking.id), { booking });
      await Promise.all(
        [
          keys.inquiry(id),
          keys.lists("Inquiries"),
          keys.lists("Bookings"),
          keys.sales,
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });

export const bookingMutation = (client: QueryClient) =>
  mutationOptions({
    mutationFn: api.confirm,
    onError: (error, booking) => {
      if (error instanceof RequestError && error.status === 409)
        return client.invalidateQueries({
          queryKey: keys.booking(booking.id),
          refetchType: "none",
        });
    },
    onSuccess: async ({ booking }) => {
      const queryKey = keys.booking(booking.id);
      await client.cancelQueries({ queryKey });
      if (!client.isMutating()) return;
      client.setQueryData(queryKey, { booking });
      const affected: Array<readonly unknown[]> = [
        keys.lists("Bookings"),
        keys.finance(booking.id),
      ];
      if (booking.tripId)
        affected.push(
          keys.linked(booking.tripId),
          keys.trip(booking.tripId),
          keys.operations,
        );
      await Promise.all(
        affected.map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });

export function travelerMutation(client: QueryClient, id: string) {
  const queryKey = keys.travelers(id);
  return mutationOptions({
    mutationFn: async (input: Parameters<typeof api.traveler>[1]) =>
      api.traveler(id, input),
    // Only a name correction is reversible locally. Capacity and deletion are server decisions.
    onMutate: async (input) => {
      if (!input.id || !("fullName" in input)) return;
      await client.cancelQueries({ queryKey });
      const before = client.getQueryData<{ travelers: Traveler[] }>(queryKey);
      if (before)
        client.setQueryData(queryKey, {
          travelers: before.travelers.map((t) =>
            t.id === input.id ? { ...t, fullName: input.fullName } : t,
          ),
        });
      return before;
    },
    onError: (_error, _input, before) => {
      if (before && client.isMutating()) client.setQueryData(queryKey, before);
    },
    onSuccess: async () => {
      await Promise.all(
        [keys.operations, queryKey].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
export function periodMutation(client: QueryClient, id: string) {
  return mutationOptions({
    mutationFn: async (input: Parameters<typeof api.period>[1]) =>
      api.period(id, input),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: keys.availability(id) }),
  });
}
// The admin has one edit dialog. The synchronous cache check also covers two
// clicks before React has painted the pending state.
function useWrite<T, V, C>(options: UseMutationOptions<T, Error, V, C>) {
  const client = useQueryClient();
  const mutation = useMutation(options);
  const mutate: typeof mutation.mutate = (...args) => {
    if (!client.isMutating()) mutation.mutate(...args);
  };
  return { ...mutation, mutate };
}
export const useConvertInquiry = () =>
  useWrite(convertInquiryMutation(useQueryClient()));
export const useSaveInquiry = () => useWrite(inquiryMutation(useQueryClient()));
export const useConfirmBooking = () =>
  useWrite(bookingMutation(useQueryClient()));
export const useTraveler = (id: string) =>
  useWrite(travelerMutation(useQueryClient(), id));
export const usePeriod = (id: string) =>
  useWrite(periodMutation(useQueryClient(), id));
