"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApplicationStatusBadge } from "@/components/applications/application-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getApplicationsControllerListJobApplicationsQueryKey,
  useApplicationsControllerBulkRejectApplications,
  useApplicationsControllerListJobApplications,
  useApplicationsControllerRescoreApplication,
} from "@/lib/api/generated/applications/applications";
import {
  getMyJobsControllerListMyJobsQueryKey,
  useMyJobsControllerGetMyJob,
} from "@/lib/api/generated/jobs/jobs";
import type {
  ApplicationsControllerListJobApplicationsParams,
  BulkRejectResponse,
  RecruiterApplicationItem,
} from "@/lib/api/generated/model";
import { ApiError, apiErrorMessage } from "@/lib/api/mutator";
import {
  APPLICANTS_PAGE_SIZE,
  buildApplicantQuery,
  buildApplicationHref,
  isFinalStatus,
  isScoring,
  parseApplicantParams,
  RECRUITER_STATUS_LABELS,
  SCORE_POLL_INTERVAL_MS,
} from "@/lib/applications/applicants";
import type { ApplicationStatus } from "@/lib/applications/status";
import { formatTimestampVi } from "@/lib/jobs/format";
import { MatchScore } from "./match-score";

type Params = ApplicationsControllerListJobApplicationsParams;

/** Applicants of one job, best AI score first (W12, APP-04, APP-06). */
export function ApplicantsView({ jobId }: { jobId: string }) {
  const router = useRouter();
  const params = parseApplicantParams(useSearchParams());
  const urlQuery = buildApplicantQuery(params);
  const jobQuery = useMyJobsControllerGetMyJob(jobId);

  function navigate(next: Params) {
    router.replace(
      `/recruiter/jobs/${jobId}/applicants${buildApplicantQuery(next)}`,
      { scroll: false },
    );
  }

  const jobError: unknown = jobQuery.error;
  if (jobError instanceof ApiError && jobError.status === 404) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-lg border border-border p-8 text-center">
        <h1 className="text-xl font-semibold">Không tìm thấy tin tuyển dụng</h1>
        <Button asChild variant="outline">
          <Link href="/recruiter/jobs">Quay lại danh sách tin</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Link
          href="/recruiter/jobs"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Tin của tôi
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">
          {jobQuery.data
            ? `${jobQuery.data.title} — ${jobQuery.data.applicationCount} đơn`
            : "Ứng viên"}
        </h1>
        <p className="text-xs text-muted-foreground">
          Điểm do AI chấm, chỉ để tham khảo. Đơn chưa có điểm nằm cuối danh
          sách.
        </p>
      </div>

      {/* Remounted when the URL changes, so inputs and selection match it. */}
      <Filters key={`filters${urlQuery}`} params={params} onChange={navigate} />
      <ApplicantTable
        key={`table${urlQuery}`}
        jobId={jobId}
        params={params}
        onPageChange={(page) => navigate({ ...params, page })}
      />
    </div>
  );
}

function Filters({
  params,
  onChange,
}: {
  params: Params;
  onChange: (next: Params) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (name: string) => {
      const raw = String(form.get(name) ?? "").trim();
      return raw === "" ? undefined : Number(raw);
    };
    const minScore = read("minScore");
    const maxScore = read("maxScore");
    if (
      minScore !== undefined &&
      maxScore !== undefined &&
      minScore > maxScore
    ) {
      setError("Điểm từ phải nhỏ hơn hoặc bằng điểm đến.");
      return;
    }
    setError(null);
    onChange({
      status: (form.get("status") || undefined) as
        | ApplicationStatus
        | undefined,
      minScore,
      maxScore,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="applicant-status">Trạng thái</Label>
          <select
            id="applicant-status"
            name="status"
            defaultValue={params.status ?? ""}
            onChange={(event) => event.currentTarget.form?.requestSubmit()}
            className="block h-9 rounded-md border border-border bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Tất cả</option>
            {Object.entries(RECRUITER_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="applicant-min-score">Điểm từ</Label>
          <Input
            id="applicant-min-score"
            name="minScore"
            type="number"
            min={0}
            max={100}
            step={1}
            defaultValue={params.minScore ?? ""}
            placeholder="0"
            className="w-20"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="applicant-max-score">Đến</Label>
          <Input
            id="applicant-max-score"
            name="maxScore"
            type="number"
            min={0}
            max={100}
            step={1}
            defaultValue={params.maxScore ?? ""}
            placeholder="100"
            className="w-20"
          />
        </div>
        <Button type="submit" variant="outline">
          Lọc
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

function ApplicantTable({
  jobId,
  params,
  onPageChange,
}: {
  jobId: string;
  params: Params & { page: number };
  onPageChange: (page: number) => void;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    rejected: number;
    skipped: { id: string; text: string }[];
  } | null>(null);

  const query = useApplicationsControllerListJobApplications(jobId, params, {
    query: {
      // Statuses change on the detail page, so a cached list is out of date.
      refetchOnMount: "always",
      refetchInterval: (q) =>
        q.state.data?.data.some(isScoring) ? SCORE_POLL_INTERVAL_MS : false,
    },
  });
  const rejectMutation = useApplicationsControllerBulkRejectApplications();
  const rescoreMutation = useApplicationsControllerRescoreApplication();
  const isBusy = rejectMutation.isPending || rescoreMutation.isPending;

  const rows = query.data?.data ?? [];
  const selectable = rows.filter((row) => !isFinalStatus(row.status));
  // Polling can finish or remove a selected application; count only what is left.
  const selectedRows = selectable.filter((row) => selected.has(row.id));
  const totalPages = Math.max(
    1,
    Math.ceil((query.data?.meta.total ?? 0) / APPLICANTS_PAGE_SIZE),
  );

  function invalidateList() {
    void queryClient.invalidateQueries({
      queryKey: getMyJobsControllerListMyJobsQueryKey(),
    });
    return queryClient.invalidateQueries({
      queryKey: getApplicationsControllerListJobApplicationsQueryKey(jobId),
    });
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  }

  function describeSkipped(item: BulkRejectResponse["skipped"][number]) {
    const name =
      rows.find((row) => row.id === item.id)?.candidate.fullName ?? "Một đơn";
    return item.status
      ? `${name}: đã ở trạng thái "${RECRUITER_STATUS_LABELS[item.status]}"`
      : `${name}: không còn thuộc tin này`;
  }

  async function handleReject() {
    const ids = selectedRows.map((row) => row.id);
    if (
      !window.confirm(
        `Chuyển ${ids.length} đơn sang "Không phù hợp"? Đây là trạng thái cuối và mỗi ứng viên sẽ nhận email báo kết quả.`,
      )
    ) {
      return;
    }
    setError(null);
    setResult(null);
    try {
      const response = await rejectMutation.mutateAsync({
        jobId,
        data: { applicationIds: ids },
      });
      setSelected(new Set());
      setResult({
        rejected: response.rejected.length,
        skipped: response.skipped.map((item) => ({
          id: item.id,
          text: describeSkipped(item),
        })),
      });
    } catch (err) {
      setError(
        apiErrorMessage(err, "Không thể đổi trạng thái. Vui lòng thử lại."),
      );
    }
    await invalidateList();
  }

  async function handleRescore(row: RecruiterApplicationItem) {
    setError(null);
    setResult(null);
    try {
      await rescoreMutation.mutateAsync({ id: row.id });
    } catch (err) {
      setError(
        apiErrorMessage(err, "Không thể chấm lại đơn. Vui lòng thử lại."),
      );
    }
    await invalidateList();
  }

  if (query.isPending) {
    return <div className="h-64 animate-pulse rounded-lg bg-muted/40" />;
  }

  if (query.isError && !query.data) {
    return (
      <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
        <p className="text-sm text-destructive">
          Không thể tải danh sách ứng viên.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
        >
          Thử lại
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}
      {result && (
        <div
          role="status"
          className="space-y-1 rounded-md border border-border bg-muted/30 px-4 py-3 text-sm"
        >
          <p>
            Đã chuyển {result.rejected} đơn sang &quot;Không phù hợp&quot;.
          </p>
          {result.skipped.length > 0 && (
            <>
              <p>Bỏ qua {result.skipped.length} đơn:</p>
              <ul className="list-disc pl-5">
                {result.skipped.map((item) => (
                  <li key={item.id}>{item.text}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-border p-10 text-center text-sm text-muted-foreground">
          Không có đơn nào phù hợp với bộ lọc.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="p-3">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả đơn chưa có kết quả"
                    disabled={selectable.length === 0 || isBusy}
                    checked={
                      selectable.length > 0 &&
                      selectedRows.length === selectable.length
                    }
                    onChange={(event) =>
                      setSelected(
                        new Set(
                          event.target.checked
                            ? selectable.map((row) => row.id)
                            : [],
                        ),
                      )
                    }
                  />
                </th>
                <th className="p-3 font-medium">Ứng viên</th>
                <th className="p-3 font-medium">Điểm</th>
                <th className="p-3 font-medium">Tóm tắt</th>
                <th className="p-3 font-medium">Trạng thái</th>
                <th className="p-3 font-medium">Nộp</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border align-top">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      aria-label={`Chọn đơn của ${row.candidate.fullName}`}
                      disabled={isFinalStatus(row.status) || isBusy}
                      checked={
                        selected.has(row.id) && !isFinalStatus(row.status)
                      }
                      onChange={() => toggle(row.id)}
                    />
                  </td>
                  <td className="p-3 font-medium">
                    <Link
                      href={buildApplicationHref(row.id, params)}
                      prefetch={false}
                      className="underline-offset-4 hover:underline"
                    >
                      {row.candidate.fullName}
                    </Link>
                  </td>
                  <td className="p-3">
                    {row.matchScore === null ? (
                      "—"
                    ) : (
                      <MatchScore score={row.matchScore} />
                    )}
                  </td>
                  <td className="p-3">
                    {isScoring(row) ? (
                      <span className="animate-pulse text-muted-foreground">
                        Đang chấm
                      </span>
                    ) : row.aiStatus === "FAILED" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-destructive">
                          {row.aiError?.message ?? "Chấm điểm chưa thành công"}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleRescore(row)}
                        >
                          Chấm lại
                        </Button>
                      </div>
                    ) : (
                      <span className="line-clamp-2">{row.summary}</span>
                    )}
                  </td>
                  <td className="p-3">
                    <ApplicationStatusBadge
                      status={row.status}
                      labels={RECRUITER_STATUS_LABELS}
                    />
                  </td>
                  <td className="whitespace-nowrap p-3 text-muted-foreground">
                    {formatTimestampVi(row.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          <span>Đã chọn {selectedRows.length}</span>
          <Button
            variant="destructive"
            size="sm"
            disabled={selectedRows.length === 0 || isBusy}
            onClick={() => void handleReject()}
          >
            {rejectMutation.isPending ? "Đang xử lý..." : "Không phù hợp"}
          </Button>
        </div>
        {(totalPages > 1 || params.page > 1) && (
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              disabled={params.page <= 1}
              onClick={() => onPageChange(params.page - 1)}
            >
              Trang trước
            </Button>
            <span className="text-sm text-muted-foreground">
              Trang {params.page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={params.page >= totalPages}
              onClick={() => onPageChange(params.page + 1)}
            >
              Trang sau
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
