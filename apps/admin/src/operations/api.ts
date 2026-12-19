import { useEffect, useState } from "react";

export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const failure = (err: unknown) =>
  err instanceof RequestError
    ? err.message
    : "The API could not be reached. Check your connection and try again.";
export const accessEvent = "crest:access-lost";

export async function request<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" = "GET",
  body?: unknown,
  signal?: AbortSignal,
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
  const result = await fetch(origin + "/api/v1/" + path, {
    method,
    credentials: "include",
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
      : AbortSignal.timeout(30000),
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
  if (!result.ok) {
    const status = result.status;
    if (!path.startsWith("auth/") && (status === 401 || status === 403)) {
      window.dispatchEvent(new CustomEvent(accessEvent, { detail: status }));
    }
    const message: Record<number, string> = {
      400: "Check the values and try again.",
      401: "Please sign in again.",
      403: "You do not have access to this action.",
      404: "The record was not found. Refresh and try again.",
      409: "This record changed or cannot be updated. Refresh and check its status.",
      422: "Check the values and try again.",
      429: "Too many requests. Wait a moment and try again.",
    };
    throw new RequestError(
      status,
      message[status] ?? "The server could not complete this request.",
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

type Result<T> = { path: string; data?: T; error?: string };
export function useResource<T>(path: string, revision = 0) {
  const [version, setVersion] = useState(0);
  const key = path + "#" + version + "-" + revision;
  const [result, setResult] = useState<Result<T>>();
  useEffect(() => {
    const ctrl = new AbortController();
    request<T>(path, "GET", undefined, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) setResult({ path: key, data });
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) setResult({ path: key, error: failure(err) });
      });
    return () => ctrl.abort();
  }, [path, key]);
  return {
    ...(result?.path === key ? result : {}),
    retry: () => setVersion((n) => n + 1),
  };
}
