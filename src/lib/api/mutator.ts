/**
 * Custom fetch mutator for Orval-generated API client (ADR-010, ADR-014).
 * Keeps the access token in memory only (browser-only, never SSR or localStorage),
 * sends `credentials: 'include'`, and deduplicates `/auth/refresh` across both
 * initial mount (React StrictMode) and concurrent 401 responses.
 */

const API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
)
  .replace(/\/api\/v1\/?$/, "")
  .replace(/\/+$/, "");

const REFRESH_PATH = "/api/v1/auth/refresh";

let accessToken: string | null = null;
/** Incremented on every explicit login/logout so stale in-flight refreshes are ignored. */
let sessionVersion = 0;

export interface RefreshedSession {
  accessToken: string;
  user: unknown;
}

interface SessionHandlers {
  onRefreshed?: (session: RefreshedSession) => void;
  onExpired?: () => void;
}

let sessionHandlers: SessionHandlers = {};
let refreshInFlight: Promise<RefreshedSession | null> | null = null;

export function setSessionHandlers(handlers: SessionHandlers): void {
  sessionHandlers = handlers;
}

export function getAccessToken(): string | null {
  // Never read shared module-level memory during Next.js SSR.
  if (typeof window === "undefined") return null;
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  if (typeof window === "undefined") return;
  sessionVersion += 1;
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

/** The API's Vietnamese message, or `fallback` when the failure has none. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  // UNKNOWN_ERROR: no API error body (a proxy's 502), only "HTTP 502".
  return error instanceof ApiError && error.code !== "UNKNOWN_ERROR"
    ? error.message
    : fallback;
}

/**
 * Shares one in-flight `POST /api/v1/auth/refresh` across StrictMode remounts
 * and concurrent 401s so rotation never triggers reuse detection (AUTH-03 AC2).
 * Ignores its own result if an explicit login/logout happened while in flight.
 */
export async function refreshSession(): Promise<RefreshedSession | null> {
  if (typeof window === "undefined") return null;
  if (refreshInFlight) return refreshInFlight;

  const versionAtStart = sessionVersion;
  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_ORIGIN}${REFRESH_PATH}`, {
        method: "POST",
        credentials: "include",
      });
      if (sessionVersion !== versionAtStart) {
        return null;
      }
      if (!res.ok) {
        accessToken = null;
        sessionHandlers.onExpired?.();
        return null;
      }
      const data = safeJsonParse(await res.text()) as Partial<RefreshedSession>;
      if (sessionVersion !== versionAtStart) {
        return null;
      }
      if (typeof data?.accessToken !== "string") {
        accessToken = null;
        sessionHandlers.onExpired?.();
        return null;
      }
      const session: RefreshedSession = {
        accessToken: data.accessToken,
        user: data.user,
      };
      accessToken = session.accessToken;
      sessionHandlers.onRefreshed?.(session);
      return session;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiFetch<T>(
  url: string,
  options?: RequestInit,
  retried = false,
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
    const errorBody =
      typeof data === "object" && data !== null
        ? (data as Partial<ApiErrorBody>)
        : undefined;

    if (
      res.status === 401 &&
      errorBody?.code === "UNAUTHENTICATED" &&
      !retried &&
      url !== REFRESH_PATH &&
      typeof window !== "undefined"
    ) {
      const refreshed = await refreshSession();
      if (refreshed) {
        const retryHeaders = new Headers(options?.headers);
        retryHeaders.set("Authorization", `Bearer ${refreshed.accessToken}`);
        return apiFetch<T>(url, { ...options, headers: retryHeaders }, true);
      }
    }

    throw new ApiError(res.status, errorBody);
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
