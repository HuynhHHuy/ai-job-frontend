import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  ApiError,
  apiFetch,
  getAccessToken,
  refreshSession,
  setAccessToken,
  setSessionHandlers,
} from "./mutator.ts";

const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    globalThis.window = originalWindow;
  }
  setAccessToken(null);
  setSessionHandlers({});
});

describe("apiFetch mutator", () => {
  it("ignores accessToken on the server (SSR) when window is undefined", () => {
    delete (globalThis as { window?: unknown }).window;
    setAccessToken("secret-token");
    assert.equal(getAccessToken(), null);
  });

  it("sends credentials: include, attaches Bearer token in browser, and respects caller Authorization", async () => {
    (globalThis as { window?: unknown }).window = {};
    setAccessToken("browser-token");

    const calls: { url: string; init?: RequestInit }[] = [];
    globalThis.fetch = (async (input, init) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    const result = await apiFetch<{ ok: boolean }>("/api/v1/me");
    assert.deepEqual(result, { ok: true });
    assert.equal(calls[0]?.url, "http://localhost:3000/api/v1/me");
    assert.equal(calls[0]?.init?.credentials, "include");
    assert.equal(
      new Headers(calls[0]?.init?.headers).get("Authorization"),
      "Bearer browser-token",
    );

    await apiFetch("/api/v1/me", {
      headers: { Authorization: "Bearer custom" },
    });
    assert.equal(
      new Headers(calls[1]?.init?.headers).get("Authorization"),
      "Bearer custom",
    );
  });

  it("returns undefined for 204 No Content without throwing on empty body", async () => {
    globalThis.fetch = (async () =>
      new Response(null, { status: 204 })) as typeof fetch;

    const res = await apiFetch<void>("/api/v1/auth/logout", { method: "POST" });
    assert.equal(res, undefined);
  });

  it("throws structured ApiError on JSON errors and falls back on non-JSON errors", async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          statusCode: 422,
          code: "INVALID_STATUS_TRANSITION",
          message: "Không thể chuyển trạng thái",
          details: [{ field: "status", message: "Sai trạng thái" }],
          requestId: "req-1",
          meta: { currentStatus: "OPEN" },
        }),
        { status: 422 },
      )) as typeof fetch;

    await assert.rejects(
      () => apiFetch("/api/v1/jobs/1/publish", { method: "POST" }),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 422);
        assert.equal(err.code, "INVALID_STATUS_TRANSITION");
        assert.equal(err.message, "Không thể chuyển trạng thái");
        assert.deepEqual(err.meta, { currentStatus: "OPEN" });
        return true;
      },
    );

    globalThis.fetch = (async () =>
      new Response("Bad Gateway", { status: 502 })) as typeof fetch;

    await assert.rejects(
      () => apiFetch("/api/v1/me"),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 502);
        assert.equal(err.code, "UNKNOWN_ERROR");
        return true;
      },
    );
  });

  it("deduplicates concurrent 401 UNAUTHENTICATED into one /auth/refresh and retries", async () => {
    (globalThis as { window?: unknown }).window = {};
    setAccessToken("expired-token");

    let refreshCount = 0;
    let refreshedCallbackCount = 0;
    setSessionHandlers({
      onRefreshed: () => {
        refreshedCallbackCount += 1;
      },
    });

    globalThis.fetch = (async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/refresh")) {
        refreshCount += 1;
        return new Response(
          JSON.stringify({ accessToken: "fresh-token", user: { id: "u1" } }),
          { status: 200 },
        );
      }
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer expired-token") {
        return new Response(
          JSON.stringify({
            statusCode: 401,
            code: "UNAUTHENTICATED",
            message: "Hết hạn",
          }),
          { status: 401 },
        );
      }
      return new Response(JSON.stringify({ url, auth }), { status: 200 });
    }) as typeof fetch;

    const [a, b] = await Promise.all([
      apiFetch<{ url: string; auth: string }>("/api/v1/me"),
      apiFetch<{ url: string; auth: string }>("/api/v1/me/company"),
    ]);

    assert.equal(refreshCount, 1);
    assert.equal(refreshedCallbackCount, 1);
    assert.equal(getAccessToken(), "fresh-token");
    assert.equal(a.auth, "Bearer fresh-token");
    assert.equal(b.auth, "Bearer fresh-token");
  });

  it("clears session and throws original 401 when /auth/refresh fails", async () => {
    (globalThis as { window?: unknown }).window = {};
    setAccessToken("expired-token");

    let expiredCalled = false;
    setSessionHandlers({
      onExpired: () => {
        expiredCalled = true;
      },
    });

    globalThis.fetch = (async (input) => {
      if (String(input).endsWith("/api/v1/auth/refresh")) {
        return new Response(
          JSON.stringify({ statusCode: 401, code: "REFRESH_TOKEN_INVALID" }),
          { status: 401 },
        );
      }
      return new Response(
        JSON.stringify({ statusCode: 401, code: "UNAUTHENTICATED" }),
        { status: 401 },
      );
    }) as typeof fetch;

    await assert.rejects(
      () => apiFetch("/api/v1/me"),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.code, "UNAUTHENTICATED");
        return true;
      },
    );
    assert.equal(expiredCalled, true);
    assert.equal(getAccessToken(), null);
  });

  it("deduplicates concurrent refreshSession() calls (StrictMode mount) into one POST", async () => {
    (globalThis as { window?: unknown }).window = {};
    let refreshCount = 0;

    globalThis.fetch = (async () => {
      refreshCount += 1;
      return new Response(
        JSON.stringify({ accessToken: "t1", user: { id: "u1" } }),
        { status: 200 },
      );
    }) as typeof fetch;

    const [r1, r2] = await Promise.all([refreshSession(), refreshSession()]);

    assert.equal(refreshCount, 1);
    assert.equal(r1?.accessToken, "t1");
    assert.equal(r2?.accessToken, "t1");
  });

  it("does not overwrite a newer login token when an earlier refresh fails in flight", async () => {
    (globalThis as { window?: unknown }).window = {};
    let resolveRefresh!: (res: Response) => void;
    let expiredCalled = false;
    setSessionHandlers({
      onExpired: () => {
        expiredCalled = true;
      },
    });

    globalThis.fetch = (() =>
      new Promise<Response>((resolve) => {
        resolveRefresh = resolve;
      })) as typeof fetch;

    const pending = refreshSession();
    // User logs in while the initial refresh is still in flight.
    setAccessToken("fresh-login-token");
    resolveRefresh(
      new Response(JSON.stringify({ code: "REFRESH_TOKEN_INVALID" }), {
        status: 401,
      }),
    );

    const result = await pending;
    assert.equal(result, null);
    assert.equal(expiredCalled, false);
    assert.equal(getAccessToken(), "fresh-login-token");
  });
});
