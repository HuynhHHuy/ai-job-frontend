import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "../api/mutator.ts";
import {
  formatCvApiError,
  formatFileSize,
  hasPendingCv,
  MAX_CV_BYTES,
  validateCvPdfFile,
} from "./cv-helpers.ts";

describe("cv-helpers (S5-08)", () => {
  it("validates PDF extension/MIME and 5 MB size cap", () => {
    assert.equal(
      validateCvPdfFile({
        name: "resume.pdf",
        size: 1024,
        type: "application/pdf",
      }),
      null,
    );
    assert.equal(
      validateCvPdfFile({ name: "resume.PDF", size: 1024, type: "" }),
      null,
    );
    assert.ok(
      validateCvPdfFile({ name: "empty.pdf", size: 0, type: "application/pdf" }),
    );
    assert.match(
      validateCvPdfFile({
        name: "big.pdf",
        size: MAX_CV_BYTES + 1,
        type: "application/pdf",
      }) ?? "",
      /5 MB/,
    );
    assert.match(
      validateCvPdfFile({
        name: "doc.docx",
        size: 1024,
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }) ?? "",
      /PDF/,
    );
  });

  it("formats file sizes cleanly", () => {
    assert.equal(formatFileSize(512), "512 B");
    assert.equal(formatFileSize(1536), "1.5 KB");
    assert.equal(formatFileSize(2 * 1024 * 1024), "2.00 MB");
  });

  it("enables polling only when at least one CV is PENDING or PROCESSING", () => {
    assert.equal(hasPendingCv([]), false);
    assert.equal(
      hasPendingCv([{ aiStatus: "DONE" }, { aiStatus: "FAILED" }]),
      false,
    );
    assert.equal(
      hasPendingCv([{ aiStatus: "DONE" }, { aiStatus: "PENDING" }]),
      true,
    );
    assert.equal(hasPendingCv([{ aiStatus: "PROCESSING" }]), true);
  });

  it("maps known CV ApiError codes to Vietnamese messages", () => {
    assert.match(
      formatCvApiError(new ApiError(422, { code: "CV_LIMIT_REACHED" }), "Lỗi"),
      /5 CV/,
    );
    assert.match(
      formatCvApiError(
        new ApiError(429, { code: "REPARSE_LIMIT_REACHED" }),
        "Lỗi",
      ),
      /3 lượt/,
    );
    assert.match(
      formatCvApiError(
        new ApiError(422, { code: "CV_NOT_REPARSABLE" }),
        "Lỗi",
      ),
      /không thể phân tích lại/,
    );
    assert.equal(formatCvApiError(null, "Fallback"), "Fallback");
  });

  it("falls back when the error has no message for users", () => {
    assert.equal(
      formatCvApiError(new TypeError("Failed to fetch"), "Fallback"),
      "Fallback",
    );
    assert.equal(formatCvApiError(new ApiError(502), "Fallback"), "Fallback");
  });
});
