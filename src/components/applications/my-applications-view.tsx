"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  getApplicationsControllerListMyApplicationsQueryKey,
  useApplicationsControllerListMyApplications,
  useApplicationsControllerWithdrawApplication,
} from "@/lib/api/generated/applications/applications";
import type { CandidateApplication } from "@/lib/api/generated/model";
import { ApiError } from "@/lib/api/mutator";
import {
  APPLICATION_STATUS_LABELS,
  canWithdraw,
  currentStatusFromError,
  FIT_LEVEL_LABELS,
  type ApplicationStatus,
} from "@/lib/applications/status";
import { formatTimestampVi } from "@/lib/jobs/format";
import { ApplicationStatusBadge } from "./application-status-badge";

const PAGE_SIZE = 10;

/** Candidate's submitted applications (W07, APP-02, APP-03). */
export function MyApplicationsView() {
  const queryClient = useQueryClient();
  const justSubmitted = useSearchParams().get("submitted") === "1";
  const [status, setStatus] = useState<ApplicationStatus | "">("");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<string | null>(
    justSubmitted ? "Đã nộp đơn." : null,
  );
  const [error, setError] = useState<string | null>(null);

  const query = useApplicationsControllerListMyApplications({
    ...(status ? { status } : {}),
    page,
    pageSize: PAGE_SIZE,
  });
  const withdrawMutation = useApplicationsControllerWithdrawApplication();

  const applications = query.data?.data ?? [];
  const totalPages = Math.max(
    1,
    Math.ceil((query.data?.meta.total ?? 0) / PAGE_SIZE),
  );

  async function handleWithdraw(application: CandidateApplication) {
    if (
      !window.confirm(
        `Rút đơn ứng tuyển "${application.job.title}"? Bạn sẽ không nộp lại được vào tin này.`,
      )
    ) {
      return;
    }
    setNotice(null);
    setError(null);
    try {
      await withdrawMutation.mutateAsync({ id: application.id });
      setNotice(`Đã rút đơn "${application.job.title}".`);
      // The withdrawn item leaves a filtered list; don't strand on an empty page.
      if (status && applications.length === 1 && page > 1) setPage(page - 1);
    } catch (err) {
      const current = currentStatusFromError(err);
      setError(
        current
          ? `Không rút được đơn: đơn đang ở trạng thái "${APPLICATION_STATUS_LABELS[current]}".`
          : err instanceof ApiError && err.code !== "UNKNOWN_ERROR"
            ? err.message
            : "Không thể rút đơn. Vui lòng thử lại.",
      );
    }
    await queryClient.invalidateQueries({
      queryKey: getApplicationsControllerListMyApplicationsQueryKey(),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Đơn của tôi</h1>
        <div className="flex items-center gap-2">
          <Label htmlFor="application-status-filter">Lọc:</Label>
          <select
            id="application-status-filter"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as ApplicationStatus | "");
              setPage(1);
            }}
            className="h-9 rounded-md border border-border bg-transparent px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(APPLICATION_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {query.isPending ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-lg bg-muted/40" />
          <div className="h-24 animate-pulse rounded-lg bg-muted/40" />
        </div>
      ) : query.isError && !query.data ? (
        <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
          <p className="text-sm text-destructive">
            Không thể tải danh sách đơn.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            Thử lại
          </Button>
        </div>
      ) : applications.length === 0 ? (
        <div className="space-y-3 rounded-lg border border-border p-10 text-center">
          <p className="text-sm text-muted-foreground">
            {status
              ? "Không có đơn nào ở trạng thái này."
              : "Bạn chưa nộp đơn nào."}
          </p>
          {!status && (
            <Button asChild>
              <Link href="/">Tìm việc</Link>
            </Button>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {applications.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              isBusy={withdrawMutation.isPending}
              onWithdraw={() => void handleWithdraw(application)}
            />
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Trang trước
          </Button>
          <span className="text-sm text-muted-foreground">
            Trang {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </Button>
        </div>
      )}
    </div>
  );
}

function ApplicationCard({
  application,
  isBusy,
  onWithdraw,
}: {
  application: CandidateApplication;
  isBusy: boolean;
  onWithdraw: () => void;
}) {
  const { job, cv, fit, status } = application;
  const missingSkills = fit
    ? [...fit.missingRequiredSkills, ...fit.missingNiceToHaveSkills]
    : [];

  return (
    <li className="space-y-2 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="min-w-0 break-words">
          <Link
            href={`/jobs/${job.id}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {job.title}
          </Link>
          <span className="text-muted-foreground"> · {job.companyName}</span>
        </p>
        <span className="text-xs text-muted-foreground">
          Nộp {formatTimestampVi(application.createdAt)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <ApplicationStatusBadge status={status} />
        <span className="min-w-0 break-all text-xs text-muted-foreground">
          CV: {cv.fileName}
        </span>
        {canWithdraw(status) && (
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            disabled={isBusy}
            onClick={onWithdraw}
          >
            Rút đơn
          </Button>
        )}
      </div>
      {fit && (
        <p className="text-sm text-muted-foreground">
          Mức phù hợp:{" "}
          <span className="font-medium text-foreground">
            {FIT_LEVEL_LABELS[fit.level]}
          </span>
          {missingSkills.length > 0 && (
            <> · Kỹ năng còn thiếu: {missingSkills.join(", ")}</>
          )}
        </p>
      )}
    </li>
  );
}
