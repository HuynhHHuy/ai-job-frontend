/**
 * Custom fetch mutator for Orval-generated API client (ADR-010, ADR-014).
 * Keeps the access token in memory only (never localStorage) and always sends
 * `credentials: 'include'` so the `__Secure-refresh` cookie is attached.
 */

const API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
)
  .replace(/\/api\/v1\/?$/, "")
  .replace(/\/+$/, "");

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  // Never read shared module-level memory during Next.js SSR.
  if (typeof window === "undefined") return null;
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  if (typeof window === "undefined") return;
  accessToken = token;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: ApiErrorDetail[];
  requestId?: string;
  meta?: Record<string, unknown>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];
  readonly requestId?: string;
  readonly meta?: Record<string, unknown>;

  constructor(status: number, body?: Partial<ApiErrorBody>) {
    super(body?.message ?? `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code ?? "UNKNOWN_ERROR";
    this.details = body?.details ?? [];
    this.requestId = body?.requestId;
    this.meta = body?.meta;
  }
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const headers = new Headers(options?.headers);
  const token = getAccessToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_ORIGIN}${url}`, {
    ...options,
    credentials: "include",
    headers,
  });

  const text = await res.text();
  const data = text ? safeJsonParse(text) : undefined;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data === "object" && data !== null
        ? (data as Partial<ApiErrorBody>)
        : undefined,
    );
  }

  return data as T;
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
