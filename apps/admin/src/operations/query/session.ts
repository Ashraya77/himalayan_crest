import { queryOptions } from "@tanstack/react-query";
import { request, RequestError } from "../api.ts";
import { keys } from "./keys.ts";

type User = {
  id: string;
  role: string;
  name?: string;
  email: string;
  mustChangePassword?: boolean;
};
async function getSession(signal: AbortSignal) {
  try {
    const result = await request<{ user: User } | null>(
      "auth/get-session",
      "GET",
      undefined,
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
}

export const sessionOptions = queryOptions({
  queryKey: keys.session,
  queryFn: ({ signal }) => getSession(signal),
  staleTime: 10_000,
  retry: false,
  refetchOnWindowFocus: "always",
  refetchOnReconnect: "always",
  refetchInterval: (query) =>
    query.state.data?.role === "admin" ? 300_000 : false,
  gcTime: 0,
});
