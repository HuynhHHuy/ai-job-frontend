import type {
  CandidateApplication,
  CandidateApplicationFitLevel,
} from "../api/generated/model/index.ts";
import { ApiError } from "../api/mutator.ts";

export type ApplicationStatus = CandidateApplication["status"];

/** Status names shared by the candidate UI and emails (APP-02 AC3). */
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  SUBMITTED: "Đã nộp",
  REVIEWING: "Đang xem xét",
  SHORTLISTED: "Vào vòng tiếp theo",
  HIRED: "Trúng tuyển",
  REJECTED: "Không phù hợp",
  WITHDRAWN: "Đã rút",
};

export const APPLICATION_STATUS_CLASSES: Record<ApplicationStatus, string> = {
  SUBMITTED: "border-blue-300 bg-blue-50 text-blue-800",
  REVIEWING: "border-amber-300 bg-amber-50 text-amber-800",
  SHORTLISTED: "border-emerald-300 bg-emerald-50 text-emerald-800",
  HIRED: "border-emerald-600 bg-emerald-600 text-white",
  REJECTED: "border-red-300 bg-red-50 text-red-800",
  WITHDRAWN: "border-border bg-muted text-muted-foreground",
};

export const FIT_LEVEL_LABELS: Record<CandidateApplicationFitLevel, string> = {
  HIGH: "Cao",
  MEDIUM: "Trung bình",
  LOW: "Thấp",
};

export function isApplicationStatus(
  value: unknown,
): value is ApplicationStatus {
  return typeof value === "string" && Object.hasOwn(APPLICATION_STATUS_LABELS, value);
}

/** BR-05: the candidate can only withdraw before a decision is made. */
export function canWithdraw(status: ApplicationStatus): boolean {
  return status === "SUBMITTED" || status === "REVIEWING";
}

/** The status the API says the application is in now (422 INVALID_STATUS_TRANSITION). */
export function currentStatusFromError(
  error: unknown,
): ApplicationStatus | null {
  if (
    !(error instanceof ApiError) ||
    error.code !== "INVALID_STATUS_TRANSITION"
  ) {
    return null;
  }
  const current = error.meta?.currentStatus;
  return isApplicationStatus(current) ? current : null;
}
