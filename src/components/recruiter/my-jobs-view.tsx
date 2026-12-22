"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  getJobsControllerGetPublicJobQueryKey,
  getMyJobsControllerGetMyJobQueryKey,
  getMyJobsControllerListMyJobsQueryKey,
  useJobsControllerCloseJob,
  useJobsControllerDeleteJob,
  useJobsControllerPublishJob,
  useJobsControllerReopenJob,
  useMyJobsControllerListMyJobs,
} from "@/lib/api/generated/jobs/jobs";
import { getSearchControllerSearchJobsQueryKey } from "@/lib/api/generated/search/search";
import type {
  MyJobsControllerListMyJobsStatus,
  RecruiterJob,
} from "@/lib/api/generated/model";
import { ApiError } from "@/lib/api/mutator";
import { formatDateVi, formatSalary } from "@/lib/jobs/format";

const STATUS_TABS: Array<{
  value: MyJobsControllerListMyJobsStatus | undefined;
  label: string;
}> = [
  { value: undefined, label: "Tất cả" },
  { value: "DRAFT", label: "Nháp" },
  { value: "OPEN", label: "Đang mở" },
  { value: "CLOSED", label: "Đã đóng" },
];

const STATUS_BADGE: Record<RecruiterJob["status"], { label: string; className: string }> = {
  DRAFT: {
    label: "Nháp",
    className: "bg-muted text-muted-foreground",
  },
  OPEN: {
    label: "Đang mở",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  CLOSED: {
    label: "Đã đóng",
    className: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  },
};

export function MyJobsView() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<
    MyJobsControllerListMyJobsStatus | undefined
  >(undefined);
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyJobIds, setBusyJobIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const query = useMyJobsControllerListMyJobs({
    ...(status ? { status } : {}),
    page,
    pageSize: 10,
  });

  const publishMutation = useJobsControllerPublishJob();
  const closeMutation = useJobsControllerCloseJob();
  const reopenMutation = useJobsControllerReopenJob();
  const deleteMutation = useJobsControllerDeleteJob();

  async function runAction(
    jobId: string,
    fn: () => Promise<unknown>,
    options: { removedFromList?: boolean; deleted?: boolean } = {},
  ) {
    setActionError(null);
    setBusyJobIds((prev) => new Set(prev).add(jobId));
    try {
      await fn();
      if (options.removedFromList && query.data?.data.length === 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      }
      if (options.deleted) {
        queryClient.removeQueries({
          queryKey: getMyJobsControllerGetMyJobQueryKey(jobId),
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: getMyJobsControllerListMyJobsQueryKey(),
        }),
        ...(options.deleted
          ? []
          : [
              queryClient.invalidateQueries({
                queryKey: getMyJobsControllerGetMyJobQueryKey(jobId),
              }),
            ]),
        queryClient.invalidateQueries({
          queryKey: getJobsControllerGetPublicJobQueryKey(jobId),
        }),
        queryClient.invalidateQueries({
          queryKey: getSearchControllerSearchJobsQueryKey(),
        }),
      ]);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.message
          : "Thao tác thất bại. Vui lòng thử lại.",
      );
    } finally {
      setBusyJobIds((prev) => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    }
  }

  const total = query.data?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Tin tuyển dụng của tôi</h1>
          <p className="text-sm text-muted-foreground">
            Quản lý tin nháp, tin đang mở, hạn nộp và theo dõi số lượng hồ sơ mới.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/recruiter/company">Hồ sơ công ty</Link>
          </Button>
          <Button asChild>
            <Link href="/recruiter/jobs/new">+ Tạo tin mới</Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {STATUS_TABS.map((tab) => {
          const active = status === tab.value;
          return (
            <Button
              key={tab.label}
              size="sm"
              variant={active ? "default" : "ghost"}
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
                setActionError(null);
              }}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {actionError}
        </div>
      )}

      {query.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-lg border border-border bg-muted/40"
            />
          ))}
        </div>
      ) : query.isError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
          <p className="text-sm text-destructive">
            Không thể tải danh sách tin tuyển dụng.
          </p>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : query.data.data.length === 0 ? (
        <div className="rounded-lg border border-border p-10 text-center space-y-3">
          <p className="font-medium">Chưa có tin tuyển dụng nào</p>
          <p className="text-sm text-muted-foreground">
            Tạo hồ sơ công ty (nếu chưa có) và đăng tin tuyển dụng đầu tiên.
          </p>
          <Button asChild>
            <Link href="/recruiter/jobs/new">Tạo tin mới</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {query.data.data.map((job) => {
              const badge = STATUS_BADGE[job.status];
              const isBusy = busyJobIds.has(job.id);
              return (
                <article
                  key={job.id}
                  className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold">{job.title}</h2>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      {job.isExpired && (
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                          Hết hạn
                        </span>
                      )}
                      {job.hiddenAt && (
                        <span className="rounded bg-destructive/15 px-2 py-0.5 text-xs font-medium text-destructive">
                          Đã bị ẩn
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {job.location} ·{" "}
                      {formatSalary(job.salaryMin, job.salaryMax, job.currency)}{" "}
                      · Hạn nộp: {formatDateVi(job.deadline)}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span>
                        Tổng đơn:{" "}
                        <strong className="text-foreground">
                          {job.applicationCount}
                        </strong>
                      </span>
                      {job.newApplicationCount > 0 && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                          {job.newApplicationCount} đơn mới
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {job.applicationCount > 0 && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/recruiter/jobs/${job.id}/applicants`}>
                          Ứng viên
                        </Link>
                      </Button>
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/recruiter/jobs/${job.id}/edit`}>Sửa</Link>
                    </Button>

                    {job.status === "DRAFT" && (
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(
                            job.id,
                            () => publishMutation.mutateAsync({ id: job.id }),
                            { removedFromList: status !== undefined },
                          )
                        }
                      >
                        Đăng tin
                      </Button>
                    )}

                    {job.status === "OPEN" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(
                            job.id,
                            () => closeMutation.mutateAsync({ id: job.id }),
                            { removedFromList: status !== undefined },
                          )
                        }
                      >
                        Đóng tin
                      </Button>
                    )}

                    {job.status === "CLOSED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(
                            job.id,
                            () => reopenMutation.mutateAsync({ id: job.id }),
                            { removedFromList: status !== undefined },
                          )
                        }
                      >
                        Mở lại
                      </Button>
                    )}

                    {job.applicationCount === 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={isBusy}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Xoá tin "${job.title}"? Thao tác này không thể hoàn tác.`,
                            )
                          ) {
                            void runAction(
                              job.id,
                              () => deleteMutation.mutateAsync({ id: job.id }),
                              { removedFromList: true, deleted: true },
                            );
                          }
                        }}
                      >
                        Xoá
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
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
                onClick={() => setPage((p) => p + 1)}
              >
                Trang sau
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
