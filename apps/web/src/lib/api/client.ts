import 'server-only';

export class ApiResponseError extends Error {
  constructor(readonly status: number, readonly retryAfter: string | null) {
    super(`REST API request failed with HTTP ${status}.`);
  }
}

export async function fetchApiJson(path: string, options?: RequestInit, expectedStatus?: number): Promise<unknown> {
  const baseUrl = process.env.API_BASE_URL;
  if (!baseUrl) {
    throw new Error('API_BASE_URL is required when using the REST API.');
  }

  const base = new URL(baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  const url = new URL(path.replace(/^\/+/, ''), base);
  if (url.origin !== base.origin) {
    throw new Error('API requests must use the configured origin.');
  }

  const headers = new Headers(options?.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');

  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store', ...options, headers });
  } catch (cause) {
    throw new Error('Could not reach the REST API.', { cause });
  }

  if (!response.ok || (expectedStatus !== undefined && response.status !== expectedStatus)) {
    throw new ApiResponseError(response.status, response.headers.get('retry-after'));
  }

  try {
    return await response.json();
  } catch (cause) {
    throw new Error('The REST API returned invalid JSON.', { cause });
  }
}
