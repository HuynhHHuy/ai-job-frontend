import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  ApiError,
  apiFetch,
  getAccessToken,
  setAccessToken,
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
});
