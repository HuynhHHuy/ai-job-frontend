import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../api/mutator.ts";
import { canWithdraw, currentStatusFromError } from "./status.ts";

test("only SUBMITTED and REVIEWING can be withdrawn (BR-05)", () => {
  assert.equal(canWithdraw("SUBMITTED"), true);
  assert.equal(canWithdraw("REVIEWING"), true);
  for (const status of ["SHORTLISTED", "HIRED", "REJECTED", "WITHDRAWN"] as const) {
    assert.equal(canWithdraw(status), false);
  }
});

test("reads the current status from a rejected transition (APP-03 AC2)", () => {
  const transition = (meta?: Record<string, unknown>) =>
    new ApiError(422, { code: "INVALID_STATUS_TRANSITION", meta });
  assert.equal(
    currentStatusFromError(transition({ currentStatus: "SHORTLISTED" })),
    "SHORTLISTED",
  );
  assert.equal(currentStatusFromError(transition({ currentStatus: "toString" })), null);
  assert.equal(currentStatusFromError(transition()), null);
  assert.equal(currentStatusFromError(new Error("offline")), null);
});
