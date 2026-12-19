export class RequestError extends Error {
  readonly status: number;
  readonly fields: { field: string; message: string }[];
  constructor(
    status: number,
    message: string,
    fields: { field: string; message: string }[] = [],
  ) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
export const failure = (err: unknown) =>
  err instanceof RequestError
    ? err.message
    : "The API could not be reached. Check your connection and try again.";

export async function request<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE" = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  return adminFetch<T>("/api/v1/" + path, {
    method,
    signal,
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
}

// Orval passes the versioned API path and serialized Fetch options here.
export async function adminFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const local =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";
  const origin = (
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    (local ? "http://localhost:4000" : "")
  )
    .replace(/\/$/, "")
    .replace(/\/api\/v1$/, "");
  const timeout = AbortSignal.timeout(30_000);
  const signal = options?.signal
    ? AbortSignal.any([options.signal, timeout])
    : timeout;
  const result = await fetch(origin + path, {
    ...options,
    credentials: "include",
    cache: "no-store",
    signal,
  });
  if (!result.ok) {
    const status = result.status;
    const message: Record<number, string> = {
      400: "Check the values and try again.",
      401: "Please sign in again.",
      403: "You do not have access to this action.",
      404: "The record was not found. Refresh and try again.",
      409: "This record changed or cannot be updated. Refresh and check its status.",
      422: "Check the values and try again.",
      429: "Too many requests. Wait a moment and try again.",
    };
    const fields: RequestError["fields"] = [];
    if (status === 400 || status === 422) {
      const payload: unknown = await result.json().catch(() => null);
      if (Array.isArray(payload)) {
        for (const issue of payload) {
          if (
            typeof issue?.field === "string" &&
            typeof issue?.message === "string"
          )
            fields.push({ field: issue.field, message: issue.message });
        }
      }
    }
    throw new RequestError(
      status,
      message[status] ?? "The server could not complete this request.",
      fields,
    );
  }
  if (result.status === 204) return undefined as T;
  if (!result.headers.get("content-type")?.includes("application/json"))
    throw new RequestError(
      0,
      "Expected JSON from the API. Check NEXT_PUBLIC_API_URL.",
    );
  return result.json();
}

// Orval accepts one type parameter for the spec-declared error payload.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export type ErrorType<Payload> = RequestError;
