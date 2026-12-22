import type { CvSummary } from "../api/generated/model/index.ts";
import { ApiError } from "../api/mutator.ts";

export type CvAiStatus = CvSummary["aiStatus"];

export const MAX_CV_BYTES = 5 * 1024 * 1024;
export const MAX_ACTIVE_CVS = 5;
export const CV_POLL_INTERVAL_MS = 2500;

export const AI_STATUS_META: Record<
  CvAiStatus,
  { label: string; className: string; isPending: boolean }
> = {
  PENDING: {
    label: "Đang chờ phân tích",
    className: "border-amber-300 bg-amber-50 text-amber-800",
    isPending: true,
  },
  PROCESSING: {
    label: "Đang phân tích AI...",
    className: "border-blue-300 bg-blue-50 text-blue-800",
    isPending: true,
  },
  DONE: {
    label: "Đã phân tích",
    className: "border-emerald-300 bg-emerald-50 text-emerald-800",
    isPending: false,
  },
  FAILED: {
    label: "Phân tích lỗi",
    className: "border-red-300 bg-red-50 text-red-800",
    isPending: false,
  },
};

/** Validates a selected CV file before upload (CV-01 AC1: PDF <= 5 MB). */
export function validateCvPdfFile(file: {
  name: string;
  size: number;
  type: string;
}): string | null {
  if (file.size <= 0) {
    return "File PDF đang rỗng.";
  }
  if (file.size > MAX_CV_BYTES) {
    return "Dung lượng CV tối đa là 5 MB.";
  }
  const hasPdfExt = file.name.toLowerCase().endsWith(".pdf");
  const hasPdfMime = file.type === "application/pdf";
  if (!hasPdfExt && !hasPdfMime) {
    return "Chỉ chấp nhận file định dạng PDF (.pdf).";
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/** Returns true while any CV is still queued or being parsed (ADR-007 polling). */
export function hasPendingCv(
  cvs: readonly Pick<CvSummary, "aiStatus">[],
): boolean {
  return cvs.some(
    (cv) => cv.aiStatus === "PENDING" || cv.aiStatus === "PROCESSING",
  );
}

const CV_ERROR_MESSAGES: Record<string, string> = {
  CV_LIMIT_REACHED: "Bạn đã đạt giới hạn tối đa 5 CV. Hãy xoá bớt CV cũ trước khi tải lên.",
  FILE_TOO_LARGE: "Dung lượng CV vượt quá giới hạn 5 MB.",
  INVALID_FILE_TYPE: "File không phải định dạng PDF hợp lệ.",
  CV_NOT_REPARSABLE: "CV này không thể phân tích lại (đang xử lý, đã xong hoặc là PDF ảnh scan).",
  REPARSE_LIMIT_REACHED: "Bạn đã dùng hết 3 lượt phân tích lại trong ngày cho CV này.",
  CV_NOT_FOUND: "Không tìm thấy CV hoặc CV đã bị xoá.",
};

export function formatCvApiError(error: unknown, fallback: string): string {
  // UNKNOWN_ERROR: no API error body (a proxy's 502), only "HTTP 502".
  if (error instanceof ApiError && error.code !== "UNKNOWN_ERROR") {
    return CV_ERROR_MESSAGES[error.code] ?? error.message;
  }
  return fallback;
}
