import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { RequestError } from "../api.ts";

export function retryRead(count: number, error: unknown) {
  if (count > 0) return false;
  if (error instanceof RequestError)
    return error.status >= 500 && error.status < 600;
  return (
    error instanceof TypeError ||
    (error instanceof Error && error.name === "TimeoutError")
  );
}

export function createQueryClient(onDenied?: (status: number) => void) {
  function onError(error: unknown) {
    if (
      error instanceof RequestError &&
      (error.status === 401 || error.status === 403)
    )
      onDenied?.(error.status);
  }
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        retry: retryRead,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        networkMode: "always",
      },
      mutations: { retry: false, networkMode: "always", gcTime: 0 },
    },
  });
}

// Keep late authorization failures from a disposed workspace out of a new session.
export function createScope() {
  let handler: ((status: number) => void) | undefined;
  let mounted = false;
  const client = createQueryClient((status) => handler?.(status));
  function mount(onDenied?: (status: number) => void) {
    mounted = true;
    handler = onDenied;
    return () => {
      mounted = false;
      handler = undefined;
      // Strict Mode remounts effects synchronously in development.
      queueMicrotask(() => {
        if (!mounted) client.clear();
      });
    };
  }
  return { client, mount };
}
