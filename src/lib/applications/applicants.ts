import type {
  ApplicationsControllerListJobApplicationsParams,
  RecruiterApplicationItem,
  RecruiterJob,
} from "../api/generated/model/index.ts";
import { isApplicationStatus, type ApplicationStatus } from "./status.ts";

/** The most one bulk action accepts (APP-06 AC1), so a page can be selected whole. */
export const APPLICANTS_PAGE_SIZE = 100;
export const SCORE_POLL_INTERVAL_MS = 5000;

/** Short names on recruiter pages (W12, W13); candidates see APPLICATION_STATUS_LABELS. */
export const RECRUITER_STATUS_LABELS: Record<ApplicationStatus, string> = {
  SUBMITTED: "Mới",
  REVIEWING: "Đang xét",
  SHORTLISTED: "Vào vòng tiếp theo",
  HIRED: "Trúng tuyển",
  REJECTED: "Không phù hợp",
  WITHDRAWN: "Đã rút",
};

export function isFinalStatus(status: ApplicationStatus): boolean {
  return status === "HIRED" || status === "REJECTED" || status === "WITHDRAWN";
}

export function isScoring(
  application: Pick<RecruiterApplicationItem, "aiStatus">,
): boolean {
  return (
    application.aiStatus === "PENDING" || application.aiStatus === "PROCESSING"
  );
}

function parseInteger(
  raw: string | null,
  min: number,
  max: number,
): number | undefined {
  if (!raw || !/^\d{1,5}$/.test(raw)) return undefined;
  const value = Number(raw);
  return value >= min && value <= max ? value : undefined;
}

/** Reads the W12 filters from the URL; anything the API would reject is dropped. */
export function parseApplicantParams(
  searchParams: Pick<URLSearchParams, "get">,
): ApplicationsControllerListJobApplicationsParams & { page: number } {
  const status = searchParams.get("status");
  const minScore = parseInteger(searchParams.get("minScore"), 0, 100);
  const maxScore = parseInteger(searchParams.get("maxScore"), 0, 100);
  const isRangeValid =
    minScore === undefined || maxScore === undefined || minScore <= maxScore;
  return {
    ...(isApplicationStatus(status) ? { status } : {}),
    ...(isRangeValid && minScore !== undefined ? { minScore } : {}),
    ...(isRangeValid && maxScore !== undefined ? { maxScore } : {}),
    page: parseInteger(searchParams.get("page"), 1, 10_000) ?? 1,
    pageSize: APPLICANTS_PAGE_SIZE,
  };
}

/** The inverse of `parseApplicantParams`: `""` or `?status=...`. */
export function buildApplicantQuery(
  params: ApplicationsControllerListJobApplicationsParams,
): string {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.minScore !== undefined) {
    query.set("minScore", String(params.minScore));
  }
  if (params.maxScore !== undefined) {
    query.set("maxScore", String(params.maxScore));
  }
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const text = query.toString();
  return text ? `?${text}` : "";
}

/** W13 link that carries the W12 filters, so Prev/Next follow the same order (APP-05 AC5). */
export function buildApplicationHref(
  applicationId: string,
  params: ApplicationsControllerListJobApplicationsParams,
): string {
  return `/recruiter/applications/${applicationId}${buildApplicantQuery(params)}`;
}

export interface ApplicationNeighbour {
  id: string;
  page: number;
}

/**
 * The applications before and after `id` in the list order (APP-05 AC5).
 * `before` and `after` are the ids on the adjacent pages.
 */
export function findNeighbours(
  id: string,
  page: number,
  ids: readonly string[],
  before: readonly string[],
  after: readonly string[],
): { prev: ApplicationNeighbour | null; next: ApplicationNeighbour | null } {
  const index = ids.indexOf(id);
  if (index === -1) return { prev: null, next: null };
  const at = (neighbour: string | undefined, neighbourPage: number) =>
    neighbour ? { id: neighbour, page: neighbourPage } : null;
  return {
    prev:
      index > 0 ? at(ids[index - 1], page) : at(before.at(-1), page - 1),
    next:
      index < ids.length - 1 ? at(ids[index + 1], page) : at(after[0], page + 1),
  };
}

type ScoredContent = Pick<
  RecruiterJob,
  | "title"
  | "level"
  | "workMode"
  | "requiredSkills"
  | "niceToHaveSkills"
  | "requirements"
  | "description"
>;

/** True when an edit changed what the AI scores against (JOB-03 AC6), not e.g. the deadline. */
export function hasScoredContentChanged(
  before: ScoredContent,
  after: ScoredContent,
): boolean {
  const key = (job: ScoredContent) =>
    JSON.stringify([
      job.title,
      job.level,
      job.workMode,
      job.requiredSkills.toSorted(),
      job.niceToHaveSkills.toSorted(),
      job.requirements,
      job.description,
    ]);
  return key(before) !== key(after);
}
