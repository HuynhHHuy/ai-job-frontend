"use client";

import Link from "next/link";
import { useState } from "react";
import { ApplyDialog } from "@/components/applications/apply-dialog";
import { Button } from "@/components/ui/button";
import {
  getJobsControllerGetPublicJobQueryKey,
  useJobsControllerGetPublicJob,
} from "@/lib/api/generated/jobs/jobs";
import { ApiError } from "@/lib/api/mutator";
import { useAuth } from "@/lib/auth/auth-context";
import {
  COMPANY_SIZE_LABELS,
  formatDateVi,
  formatSalary,
  JOB_LEVEL_LABELS,
  WORK_MODE_LABELS,
} from "@/lib/jobs/format";

export function JobDetailView({ jobId }: { jobId: string }) {
  const { user, isLoading } = useAuth();
  const query = useJobsControllerGetPublicJob(jobId, {
    query: {
      enabled: !isLoading,
      queryKey: [
        ...getJobsControllerGetPublicJobQueryKey(jobId),
        user?.id ?? "guest",
      ],
    },
  });
  const [isApplying, setIsApplying] = useState(false);

  if (isLoading || query.isPending) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-32 animate-pulse rounded-lg bg-muted/50" />
        <div className="h-48 animate-pulse rounded-lg bg-muted/50" />
      </div>
    );
  }

  if (query.isError) {
    const error: unknown = query.error;
    const isNotFound = error instanceof ApiError && error.status === 404;

    return (
      <div className="mx-auto max-w-lg rounded-lg border border-border p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold">
          {isNotFound
            ? "Không tìm thấy tin tuyển dụng"
            : "Không thể tải chi tiết tin tuyển dụng"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isNotFound
            ? "Tin tuyển dụng này không tồn tại hoặc đã bị gỡ."
            : "Đã có lỗi xảy ra khi kết nối máy chủ."}
        </p>
        <div className="flex justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/">Quay lại tìm việc</Link>
          </Button>
          {!isNotFound && (
            <Button onClick={() => query.refetch()}>Thử lại</Button>
          )}
        </div>
      </div>
    );
  }

  const job = query.data;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Quay lại danh sách việc làm
        </Link>
      </div>

      {!job.isAcceptingApplications && (
        <div
          role="status"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
        >
          Tin đã ngừng nhận hồ sơ (đã đóng hoặc hết hạn nộp).
        </div>
      )}

      <header className="flex flex-col gap-4 rounded-lg border border-border bg-card p-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
          <p className="text-base font-medium text-muted-foreground">
            {job.company.name}
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded bg-primary/10 px-2.5 py-1 font-medium text-primary">
              {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
            </span>
            <span className="rounded bg-muted px-2.5 py-1">{job.location}</span>
            <span className="rounded bg-muted px-2.5 py-1">
              {WORK_MODE_LABELS[job.workMode]}
            </span>
            <span className="rounded bg-muted px-2.5 py-1">
              {JOB_LEVEL_LABELS[job.level]}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Đăng ngày {formatDateVi(job.publishedAt)} · Hạn nộp{" "}
            {formatDateVi(job.deadline)}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          {!user && job.isAcceptingApplications && (
            <Button asChild size="lg">
              <Link href={`/login?next=/jobs/${job.id}`}>Ứng tuyển</Link>
            </Button>
          )}
          {user?.role === "CANDIDATE" && job.viewerHasApplied && (
            <Button asChild variant="outline" size="lg">
              <Link href="/me/applications">Đã ứng tuyển ▸</Link>
            </Button>
          )}
          {user?.role === "CANDIDATE" &&
            !job.viewerHasApplied &&
            job.isAcceptingApplications && (
              <Button size="lg" onClick={() => setIsApplying(true)}>
                Ứng tuyển
              </Button>
            )}
        </div>
      </header>

      {isApplying && (
        <ApplyDialog
          jobId={job.id}
          jobTitle={job.title}
          companyName={job.company.name}
          onClose={() => setIsApplying(false)}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="space-y-2 rounded-lg border border-border bg-card p-6">
            <h2 className="text-lg font-semibold">Mô tả công việc</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
              {job.description}
            </p>
          </section>

          <section className="space-y-2 rounded-lg border border-border bg-card p-6">
            <h2 className="text-lg font-semibold">Yêu cầu ứng viên</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
              {job.requirements}
            </p>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="space-y-3 rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Kỹ năng</h2>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Bắt buộc
              </p>
              <div className="flex flex-wrap gap-1.5">
                {job.requiredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
            {job.niceToHaveSkills.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Cộng điểm
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {job.niceToHaveSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-border px-2.5 py-0.5 text-xs"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="space-y-2 rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Về công ty</h2>
            <p className="text-sm font-medium">{job.company.name}</p>
            {job.company.size && (
              <p className="text-xs text-muted-foreground">
                Quy mô: {COMPANY_SIZE_LABELS[job.company.size]}
              </p>
            )}
            {job.company.address && (
              <p className="text-xs text-muted-foreground">
                Địa chỉ: {job.company.address}
              </p>
            )}
            {job.company.website && (
              <p className="text-xs">
                <a
                  href={job.company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {job.company.website}
                </a>
              </p>
            )}
            {job.company.description && (
              <p className="whitespace-pre-line pt-1 text-xs leading-relaxed text-muted-foreground">
                {job.company.description}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
