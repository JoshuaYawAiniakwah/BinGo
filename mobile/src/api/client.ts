import { API_URL } from '../config';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
};

// The server answers errors as { error: "..." } or { errors: { field: ["..."] } }
function messageFrom(data: unknown, fallback: string): string {
  const body = data as { error?: unknown; errors?: Record<string, unknown[]> } | null;
  if (body?.error) return String(body.error);
  if (body?.errors) {
    const first = Object.values(body.errors).flat()[0];
    if (first) return String(first);
  }
  return fallback;
}

// A free Render server sleeps when idle and can take about a minute to wake, so the timeout is generous.
export async function apiFetch<T>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, token, timeoutMs = 75000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(messageFrom(data, `Request failed (${response.status})`), response.status);
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('The server took too long to answer. Please try again.', 0);
    }
    throw new ApiError("Can't reach the server. Check your internet connection.", 0);
  } finally {
    clearTimeout(timer);
  }
}
