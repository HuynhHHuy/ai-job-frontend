"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApplicationStatusBadge } from "@/components/applications/application-status-badge";
import { ParsedCvDetails } from "@/components/cvs/cv-detail-panel";
import { Button } from "@/components/ui/button";
import {
  getApplicationsControllerGetApplicationDetailQueryKey,
  useApplicationsControllerChangeApplicationStatus,
  useApplicationsControllerGetApplicationDetail,
  useApplicationsControllerListJobApplications,
  useApplicationsControllerOpenApplication,
  useApplicationsControllerRescoreApplication,
} from "@/lib/api/generated/applications/applications";
import { getMyJobsControllerListMyJobsQueryKey } from "@/lib/api/generated/jobs/jobs";
import type {
  ChangeApplicationStatusBodyStatus,
  RecruiterApplicationDetail,
} from "@/lib/api/generated/model";
import { ApiError, apiErrorMessage } from "@/lib/api/mutator";
import {
  APPLICANTS_PAGE_SIZE,
  buildApplicantQuery,
  buildApplicationHref,
  findNeighbours,
  isScoring,
  parseApplicantParams,
  RECRUITER_STATUS_LABELS,
  SCORE_POLL_INTERVAL_MS,
  type ApplicationNeighbour,
} from "@/lib/applications/applicants";
import { currentStatusFromError } from "@/lib/applications/status";

const TIMESTAMP_FORMAT = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

/** One application: AI score, CV and status changes (W13, APP-05, AI-02). */
export function ApplicationDetailView({
  applicationId,
}: {
  applicationId: string;
}) {
  const queryClient = useQueryClient();
  const params = parseApplicantParams(useSearchParams());
  const query = useApplicationsControllerGetApplicationDetail(applicationId, {
    query: {
      refetchInterval: (q) =>
        q.state.data && isScoring(q.state.data)
          ? SCORE_POLL_INTERVAL_MS
          : false,
    },
  });
  const { mutate: openApplication } =
    useApplicationsControllerOpenApplication();

  const loadedStatus = query.data?.status;
  useEffect(() => {
    // GET never changes the status; this marks the application as seen (APP-05 AC3, OQ-12).
    if (loadedStatus !== "SUBMITTED") return;
    openApplication(
      { id: applicationId },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey:
              getApplicationsControllerGetApplicationDetailQueryKey(
                applicationId,
              ),
          });
          void queryClient.invalidateQueries({
            queryKey: getMyJobsControllerListMyJobsQueryKey(),
          });
        },
      },
    );
  }, [applicationId, loadedStatus, openApplication, queryClient]);

  if (query.isPending) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-72 animate-pulse rounded-lg bg-muted/40" />
      </div>
    );
  }

  if (query.isError && !query.data) {
    const error: unknown = query.error;
    const isNotFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-lg border border-border p-8 text-center">
        <h1 className="text-xl font-semibold">
          {isNotFound
            ? "Không tìm thấy đơn ứng tuyển"
            : "Không thể tải đơn ứng tuyển"}
        </h1>
        <div className="flex justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/recruiter/jobs">Về danh sách tin</Link>
          </Button>
          {!isNotFound && (
            <Button onClick={() => void query.refetch()}>Thử lại</Button>
          )}
        </div>
      </div>
    );
  }

  const application = query.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/recruiter/jobs/${application.job.id}/applicants${buildApplicantQuery(params)}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Danh sách ứng viên
        </Link>
        <PrevNext application={application} params={params} />
      </div>

      <h1 className="break-words text-2xl font-bold tracking-tight">
        {application.candidate.fullName} — {application.job.title}
      </h1>

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <ScoreSection application={application} />
          <CvSection application={application} />
        </div>
        <aside className="space-y-5">
          <StatusSection application={application} />
          <section className="space-y-2 rounded-lg border border-border p-5">
            <h2 className="font-semibold">Thư giới thiệu</h2>
            <p className="whitespace-pre-line break-words text-sm text-muted-foreground">
              {application.coverLetter ?? "Ứng viên không gửi thư giới thiệu."}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

/**
 * Walks the W12 list as it was when the recruiter opened it: the cached pages
 * are not refetched, so an application that leaves the filter (Mới → Đang xét)
 * keeps its place.
 * shortcut: a page first loaded mid-review skips applications that already left
 * the filter; matters only for a status filter with over 100 results, then keep
 * a snapshot of ids instead.
 */
function PrevNext({
  application,
  params,
}: {
  application: RecruiterApplicationDetail;
  params: ReturnType<typeof parseApplicantParams>;
}) {
  const jobId = application.job.id;
  const frozen = { staleTime: Infinity, gcTime: Infinity };
  const { page } = params;

  const current = useApplicationsControllerListJobApplications(jobId, params, {
    query: frozen,
  });
  const total = current.data?.meta.total ?? 0;
  const before = useApplicationsControllerListJobApplications(
    jobId,
    { ...params, page: page - 1 },
    { query: { ...frozen, enabled: page > 1 } },
  );
  const after = useApplicationsControllerListJobApplications(
    jobId,
    { ...params, page: page + 1 },
    { query: { ...frozen, enabled: page * APPLICANTS_PAGE_SIZE < total } },
  );

  const ids = (list: typeof current) =>
    list.data?.data.map((item) => item.id) ?? [];
  const { prev, next } = findNeighbours(
    application.id,
    page,
    ids(current),
    ids(before),
    ids(after),
  );

  const link = (target: ApplicationNeighbour | null, label: string) =>
    target ? (
      <Button asChild variant="outline" size="sm">
        <Link
          href={buildApplicationHref(target.id, {
            ...params,
            page: target.page,
          })}
          prefetch={false}
        >
          {label}
        </Link>
      </Button>
    ) : (
      <Button variant="outline" size="sm" disabled>
        {label}
      </Button>
    );

  return (
    <nav aria-label="Chuyển đơn" className="flex gap-2">
      {link(prev, "‹ Trước")}
      {link(next, "Sau ›")}
    </nav>
  );
}

function StatusSection({
  application,
}: {
  application: RecruiterApplicationDetail;
}) {
  const queryClient = useQueryClient();
  const mutation = useApplicationsControllerChangeApplicationStatus();
  const [error, setError] = useState<string | null>(null);

  async function handleChange(status: ChangeApplicationStatusBodyStatus) {
    const name = application.candidate.fullName;
    if (
      status === "HIRED" &&
      !window.confirm(
        `Xác nhận ${name} trúng tuyển? Đây là trạng thái cuối, không đổi lại được. Tin tuyển dụng không tự đóng.`,
      )
    ) {
      return;
    }
    if (
      status === "REJECTED" &&
      !window.confirm(
        `Chuyển đơn của ${name} sang "Không phù hợp"? Đây là trạng thái cuối, không đổi lại được.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await mutation.mutateAsync({ id: application.id, data: { status } });
    } catch (err) {
      const current = currentStatusFromError(err);
      setError(
        current === "WITHDRAWN"
          ? "Ứng viên đã rút đơn."
          : current
            ? `Đơn đang ở trạng thái "${RECRUITER_STATUS_LABELS[current]}", không chuyển được.`
            : apiErrorMessage(
                err,
                "Không thể đổi trạng thái. Vui lòng thử lại.",
              ),
      );
    }
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: getApplicationsControllerGetApplicationDetailQueryKey(
          application.id,
        ),
      }),
      queryClient.invalidateQueries({
        queryKey: getMyJobsControllerListMyJobsQueryKey(),
      }),
    ]);
  }

  return (
    <section className="space-y-4 rounded-lg border border-border p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Trạng thái:</h2>
        <ApplicationStatusBadge
          status={application.status}
          labels={RECRUITER_STATUS_LABELS}
        />
      </div>

      {application.status === "WITHDRAWN" && !error && (
        <p className="text-sm text-muted-foreground">Ứng viên đã rút đơn.</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {application.allowedTransitions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {application.allowedTransitions.map((status) => (
            <Button
              key={status}
              size="sm"
              variant={status === "REJECTED" ? "outline" : "default"}
              disabled={mutation.isPending}
              onClick={() => void handleChange(status)}
            >
              {RECRUITER_STATUS_LABELS[status]}
            </Button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-medium">Lịch sử</h3>
        <ul className="space-y-1 text-xs text-muted-foreground">
          {application.history.toReversed().map((item) => (
            <li key={`${item.changedAt}-${item.toStatus}`}>
              {TIMESTAMP_FORMAT.format(new Date(item.changedAt))}{" "}
              <span className="text-foreground">
                {item.fromStatus === null
                  ? "Đã nộp"
                  : RECRUITER_STATUS_LABELS[item.toStatus]}
              </span>
              {item.changedBy.role === "RECRUITER" &&
                ` · ${item.changedBy.fullName}`}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ScoreSection({
  application,
}: {
  application: RecruiterApplicationDetail;
}) {
  const queryClient = useQueryClient();
  const mutation = useApplicationsControllerRescoreApplication({
    mutation: {
      onSettled: () =>
        queryClient.invalidateQueries({
          queryKey: getApplicationsControllerGetApplicationDetailQueryKey(
            application.id,
          ),
        }),
    },
  });
  const { match } = application;
  const canRescore =
    application.aiStatus === "FAILED" || Boolean(match?.isStale);

  return (
    <section className="space-y-4 rounded-lg border border-border p-5">
      {match ? (
        <>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">
              Điểm phù hợp: {match.score} / 100
            </h2>
            <p className="text-sm">
              Kỹ năng {match.subScores.skills} · Kinh nghiệm{" "}
              {match.subScores.experience} · Học vấn {match.subScores.education}{" "}
              · Cấp bậc {match.subScores.level}
            </p>
            <p className="text-xs text-muted-foreground">
              Điểm do AI chấm, chỉ để tham khảo.
            </p>
          </div>
          {match.isStale && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Tin đã được sửa sau lần chấm này. Bạn có thể chấm lại theo nội
              dung mới.
            </p>
          )}
          <p className="text-sm">
            <span className="font-medium">Tóm tắt:</span> {match.summary}
          </p>
          <TextList title="Điểm mạnh" items={match.strengths} />
          <TextList title="Còn thiếu" items={match.gaps} />
          <SkillLine label="Kỹ năng khớp" skills={match.matchedSkills} />
          <SkillLine
            label="Thiếu kỹ năng bắt buộc"
            skills={match.missingRequiredSkills}
          />
          <SkillLine
            label="Thiếu kỹ năng cộng điểm"
            skills={match.missingNiceToHaveSkills}
          />
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold">Điểm phù hợp</h2>
          {application.aiStatus === "FAILED" ? (
            <p className="text-sm text-destructive">
              {application.aiError?.message ?? "Chấm điểm chưa thành công."}
            </p>
          ) : (
            <p className="animate-pulse text-sm text-muted-foreground">
              Đang chấm. Điểm sẽ tự hiện khi có kết quả; bạn vẫn đánh giá được
              bằng file CV.
            </p>
          )}
        </>
      )}

      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {apiErrorMessage(
            mutation.error,
            "Không thể chấm lại đơn. Vui lòng thử lại.",
          )}
        </p>
      )}
      {canRescore && (
        <Button
          variant="outline"
          size="sm"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ id: application.id })}
        >
          {mutation.isPending ? "Đang gửi..." : "Chấm lại"}
        </Button>
      )}
    </section>
  );
}

function CvSection({
  application,
}: {
  application: RecruiterApplicationDetail;
}) {
  const { cv } = application;
  return (
    <section className="space-y-3 rounded-lg border border-border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="min-w-0 break-all font-semibold">CV: {cv.fileName}</h2>
        <Button asChild variant="outline" size="sm">
          <a href={cv.downloadUrl} target="_blank" rel="noopener noreferrer">
            Mở file PDF
          </a>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Link mở file có hạn 15 phút. Hết hạn thì tải lại trang.
      </p>
      {cv.parsed ? (
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            Dữ liệu đã trích xuất
          </summary>
          <ParsedCvDetails parsed={cv.parsed} />
        </details>
      ) : (
        <p className="text-sm text-muted-foreground">
          {cv.aiStatus === "FAILED"
            ? "Không trích xuất được dữ liệu từ CV này. Hãy xem file PDF."
            : "CV đang được phân tích."}
        </p>
      )}
    </section>
  );
}

function TextList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="text-sm">
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function SkillLine({ label, skills }: { label: string; skills: string[] }) {
  if (skills.length === 0) return null;
  return (
    <p className="text-sm">
      <span className="font-medium">{label}:</span> {skills.join(", ")}
    </p>
  );
}
