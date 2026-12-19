import { ApiResponseError, fetchApiJson } from '@/lib/api/client';
import { inquiry } from '@/lib/api/inquiry';

function failure(status: number, retryAfter?: string | null) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (retryAfter) headers.set('Retry-After', retryAfter);
  return Response.json({ received: false }, { status, headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || origin === 'null') return failure(403);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return failure(415);
  if (!process.env.API_BASE_URL) return failure(503);

  // Keep the public endpoint's 8 KiB limit even for chunked requests.
  const reader = request.body?.getReader();
  if (!reader) return failure(400);
  const bytes = new Uint8Array(8192);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        await reader.cancel();
        return failure(413);
      }
      bytes.set(value, size);
      size += value.length;
    }
  } catch {
    return failure(400);
  }

  const body: unknown = await new Response(bytes.subarray(0, size)).json().catch(() => null);
  const input = inquiry.safeParse(body);
  if (!input.success) return failure(400);

  const signal = AbortSignal.timeout(12000);
  try {
    const result = await fetchApiJson(
      '/api/v1/inquiries',
      {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json', Origin: origin },
        body: JSON.stringify(input.data),
        signal,
      },
      201,
    );
    if (!result || typeof result !== 'object' || !('received' in result) || result.received !== true) {
      return failure(502);
    }
    return Response.json({ received: true }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof ApiResponseError && [400, 403, 413, 429].includes(error.status)) {
      return failure(error.status, error.retryAfter);
    }
    return failure(signal.aborted ? 504 : 502);
  }
}
