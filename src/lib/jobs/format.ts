import type {
  PublicJobCompanySize,
  SearchControllerSearchJobsLevel,
  SearchControllerSearchJobsParams,
  SearchControllerSearchJobsSort,
  SearchControllerSearchJobsWorkMode,
} from "@/lib/api/generated/model";

export const WORK_MODE_LABELS: Record<
  SearchControllerSearchJobsWorkMode,
  string
> = {
  ONSITE: "Tại văn phòng",
  HYBRID: "Linh hoạt (Hybrid)",
  REMOTE: "Làm việc từ xa",
};

export const JOB_LEVEL_LABELS: Record<SearchControllerSearchJobsLevel, string> =
  {
    INTERN: "Thực tập sinh",
    FRESHER: "Fresher",
    JUNIOR: "Junior",
    MIDDLE: "Middle",
    SENIOR: "Senior",
    LEAD: "Lead",
  };

export const COMPANY_SIZE_LABELS: Record<
  NonNullable<PublicJobCompanySize>,
  string
> = {
  S_1_10: "1–10 nhân sự",
  S_11_50: "11–50 nhân sự",
  S_51_200: "51–200 nhân sự",
  S_201_1000: "201–1.000 nhân sự",
  S_1000_PLUS: "1.000+ nhân sự",
};

const VALID_WORK_MODES = new Set<string>(Object.keys(WORK_MODE_LABELS));
const VALID_LEVELS = new Set<string>(Object.keys(JOB_LEVEL_LABELS));
const VALID_SORTS = new Set<string>(["newest", "salary"]);

function formatAmount(amount: number, currency: "VND" | "USD"): string {
  if (currency === "USD") {
    return `$${amount.toLocaleString("en-US")}`;
  }
  if (amount >= 1_000_000) {
    const millions = amount / 1_000_000;
    const text = Number.isInteger(millions)
      ? millions.toString()
      : millions.toFixed(1).replace(/\.0$/, "");
    return `${text} triệu`;
  }
  return `${amount.toLocaleString("vi-VN")} VND`;
}

export function formatSalary(
  min: number | null,
  max: number | null,
  currency: "VND" | "USD",
): string {
  if (min === null && max === null) {
    return "Thoả thuận";
  }
  const suffix = currency === "VND" && ((min ?? max ?? 0) >= 1_000_000) ? " VND" : "";
  if (min !== null && max !== null) {
    if (min === max) {
      return `${formatAmount(min, currency)}${suffix}`;
    }
    return `${formatAmount(min, currency)} – ${formatAmount(max, currency)}${suffix}`;
  }
  if (min !== null) {
    return `Từ ${formatAmount(min, currency)}${suffix}`;
  }
  return `Đến ${formatAmount(max!, currency)}${suffix}`;
}

/** Formats ISO date (`YYYY-MM-DD`) or ISO timestamp to `DD/MM/YYYY`. */
export function formatDateVi(iso: string): string {
  const datePart = iso.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) {
    return iso;
  }
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/** Formats a UTC timestamp as its Vietnam calendar day, `DD/MM/YYYY`. */
export function formatTimestampVi(iso: string): string {
  return new Date(iso).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

function parseNonNegativeInt(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return undefined;
  return parsed;
}

export function parseJobSearchParams(
  searchParams: Pick<URLSearchParams, "get">,
): SearchControllerSearchJobsParams {
  const q = searchParams.get("q")?.trim() || undefined;
  const location = searchParams.get("location")?.trim() || undefined;
  const workModeRaw = searchParams.get("workMode");
  const workMode =
    workModeRaw && VALID_WORK_MODES.has(workModeRaw)
      ? (workModeRaw as SearchControllerSearchJobsWorkMode)
      : undefined;
  const levelRaw = searchParams.get("level");
  const level =
    levelRaw && VALID_LEVELS.has(levelRaw)
      ? (levelRaw as SearchControllerSearchJobsLevel)
      : undefined;
  const sortRaw = searchParams.get("sort");
  const sort =
    sortRaw && VALID_SORTS.has(sortRaw)
      ? (sortRaw as SearchControllerSearchJobsSort)
      : undefined;
  const salaryMin = parseNonNegativeInt(searchParams.get("salaryMin"));
  const salaryMax = parseNonNegativeInt(searchParams.get("salaryMax"));
  const pageRaw = parseNonNegativeInt(searchParams.get("page"));
  const page = pageRaw && pageRaw >= 1 ? pageRaw : 1;

  return {
    ...(q ? { q } : {}),
    ...(location ? { location } : {}),
    ...(workMode ? { workMode } : {}),
    ...(level ? { level } : {}),
    ...(salaryMin !== undefined ? { salaryMin } : {}),
    ...(salaryMax !== undefined ? { salaryMax } : {}),
    ...(sort ? { sort } : {}),
    page,
    pageSize: 12,
  };
}

export function buildJobSearchQuery(
  params: SearchControllerSearchJobsParams,
): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.location) sp.set("location", params.location);
  if (params.workMode) sp.set("workMode", params.workMode);
  if (params.level) sp.set("level", params.level);
  if (params.salaryMin !== undefined) sp.set("salaryMin", String(params.salaryMin));
  if (params.salaryMax !== undefined) sp.set("salaryMax", String(params.salaryMax));
  if (params.sort && params.sort !== "newest") sp.set("sort", params.sort);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/?${qs}` : "/";
}
