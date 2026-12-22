"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApplicationsControllerRescoreJobApplications } from "@/lib/api/generated/applications/applications";
import {
  getJobsControllerGetPublicJobQueryKey,
  getMyJobsControllerGetMyJobQueryKey,
  getMyJobsControllerListMyJobsQueryKey,
  useJobsControllerCreateJob,
  useJobsControllerUpdateJob,
  useMyJobsControllerGetMyJob,
} from "@/lib/api/generated/jobs/jobs";
import { getSearchControllerSearchJobsQueryKey } from "@/lib/api/generated/search/search";
import type {
  CreateJobBodyLevel,
  CreateJobBodyWorkMode,
  RecruiterJobDetail,
} from "@/lib/api/generated/model";
import { ApiError, apiErrorMessage } from "@/lib/api/mutator";
import { hasScoredContentChanged } from "@/lib/applications/applicants";
import { JOB_LEVEL_LABELS, WORK_MODE_LABELS } from "@/lib/jobs/format";
import {
  addSkills,
  findOverlappingSkills,
  MAX_SKILL_LENGTH,
  MAX_SKILLS_PER_LIST,
  removeSkill,
} from "@/lib/recruiter/skills";

const MAX_INT32 = 2_147_483_647;

function parseOptionalSalary(raw: string): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  const n = Number(trimmed);
  if (!Number.isInteger(n) || n < 0 || n > MAX_INT32) {
    return { ok: false };
  }
  return { ok: true, value: n };
}

function SkillTagInput({
  id,
  label,
  hint,
  skills,
  draft,
  onDraftChange,
  onChange,
  variant = "primary",
}: {
  id: string;
  label: string;
  hint: string;
  skills: string[];
  draft: string;
  onDraftChange: (value: string) => void;
  onChange: (next: string[]) => void;
  variant?: "primary" | "secondary";
}) {
  function commitDraft() {
    if (!draft.trim()) return;
    onChange(addSkills(skills, draft));
    onDraftChange("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commitDraft();
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <span className="text-xs text-muted-foreground">
          {skills.length}/{MAX_SKILLS_PER_LIST}
        </span>
      </div>
      <div className="flex gap-2">
        <Input
          id={id}
          maxLength={MAX_SKILL_LENGTH * 3}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={commitDraft}
          placeholder={hint}
        />
        <Button type="button" variant="outline" onClick={commitDraft}>
          Thêm
        </Button>
      </div>
      {skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {skills.map((skill) => (
            <span
              key={skill}
              className={
                variant === "primary"
                  ? "inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                  : "inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs"
              }
            >
              {skill}
              <button
                type="button"
                aria-label={`Xoá kỹ năng ${skill}`}
                onClick={() => onChange(removeSkill(skills, skill))}
                className="ml-0.5 hover:text-destructive"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function JobEditorFormInner({
  existing,
  onStaleScores,
}: {
  existing: RecruiterJobDetail | null;
  /** Called instead of leaving the page when saved edits outdate existing scores. */
  onStaleScores?: (saved: RecruiterJobDetail) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState(existing?.title ?? "");
  const [location, setLocation] = useState(existing?.location ?? "");
  const [workMode, setWorkMode] = useState<CreateJobBodyWorkMode>(
    existing?.workMode ?? "HYBRID",
  );
  const [level, setLevel] = useState<CreateJobBodyLevel>(
    existing?.level ?? "MIDDLE",
  );
  const [salaryMin, setSalaryMin] = useState(
    existing?.salaryMin !== null && existing?.salaryMin !== undefined
      ? String(existing.salaryMin)
      : "",
  );
  const [salaryMax, setSalaryMax] = useState(
    existing?.salaryMax !== null && existing?.salaryMax !== undefined
      ? String(existing.salaryMax)
      : "",
  );
  const [deadline, setDeadline] = useState(existing?.deadline ?? "");
  const [requiredSkills, setRequiredSkills] = useState<string[]>(
    existing?.requiredSkills ?? [],
  );
  const [requiredDraft, setRequiredDraft] = useState("");
  const [niceToHaveSkills, setNiceToHaveSkills] = useState<string[]>(
    existing?.niceToHaveSkills ?? [],
  );
  const [niceDraft, setNiceDraft] = useState("");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [requirements, setRequirements] = useState(existing?.requirements ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useJobsControllerCreateJob();
  const updateMutation = useJobsControllerUpdateJob();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const overlaps = findOverlappingSkills(requiredSkills, niceToHaveSkills);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const finalRequired = requiredDraft.trim()
      ? addSkills(requiredSkills, requiredDraft)
      : requiredSkills;
    const finalNice = niceDraft.trim()
      ? addSkills(niceToHaveSkills, niceDraft)
      : niceToHaveSkills;
    if (requiredDraft.trim()) {
      setRequiredSkills(finalRequired);
      setRequiredDraft("");
    }
    if (niceDraft.trim()) {
      setNiceToHaveSkills(finalNice);
      setNiceDraft("");
    }

    if (finalRequired.length === 0) {
      setErrorMsg("Cần ít nhất 1 kỹ năng bắt buộc.");
      return;
    }
    const finalOverlaps = findOverlappingSkills(finalRequired, finalNice);
    if (finalOverlaps.length > 0) {
      setErrorMsg(
        `Kỹ năng cộng điểm không được trùng với kỹ năng bắt buộc (${finalOverlaps.join(", ")}).`,
      );
      return;
    }

    const minRes = parseOptionalSalary(salaryMin);
    const maxRes = parseOptionalSalary(salaryMax);
    if (!minRes.ok || !maxRes.ok) {
      setErrorMsg("Mức lương phải là số nguyên từ 0 đến 2.147.483.647.");
      return;
    }
    if (
      minRes.value !== null &&
      maxRes.value !== null &&
      minRes.value > maxRes.value
    ) {
      setErrorMsg("Lương tối đa phải lớn hơn hoặc bằng lương tối thiểu.");
      return;
    }

    const basePayload = {
      title: title.trim(),
      description: description.trim(),
      requirements: requirements.trim(),
      requiredSkills: finalRequired,
      niceToHaveSkills: finalNice,
      location: location.trim(),
      workMode,
      level,
      salaryMin: minRes.value,
      salaryMax: maxRes.value,
      currency: "VND" as const,
    };

    try {
      if (existing) {
        const updatePayload = {
          ...basePayload,
          ...(deadline !== existing.deadline ? { deadline } : {}),
        };
        const saved = await updateMutation.mutateAsync({
          id: existing.id,
          data: updatePayload,
        });
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: getMyJobsControllerListMyJobsQueryKey(),
          }),
          queryClient.invalidateQueries({
            queryKey: getMyJobsControllerGetMyJobQueryKey(existing.id),
          }),
          queryClient.invalidateQueries({
            queryKey: getJobsControllerGetPublicJobQueryKey(existing.id),
          }),
          queryClient.invalidateQueries({
            queryKey: getSearchControllerSearchJobsQueryKey(),
          }),
        ]);
        if (
          onStaleScores &&
          saved.scoredApplicationCount > 0 &&
          hasScoredContentChanged(existing, saved)
        ) {
          onStaleScores(saved);
          return;
        }
      } else {
        await createMutation.mutateAsync({
          data: { ...basePayload, deadline },
        });
        await queryClient.invalidateQueries({
          queryKey: getMyJobsControllerListMyJobsQueryKey(),
        });
      }
      router.push("/recruiter/jobs");
    } catch (err) {
      if (err instanceof ApiError) {
        const firstDetail = err.details?.[0]?.message;
        setErrorMsg(firstDetail ? `${err.message}: ${firstDetail}` : err.message);
      } else {
        setErrorMsg("Không thể lưu tin tuyển dụng. Vui lòng thử lại.");
      }
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-lg border border-border bg-card p-6"
    >
      {existing && existing.scoredApplicationCount > 0 && (
        <div
          role="status"
          className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
        >
          Tin đã có <strong>{existing.scoredApplicationCount}</strong> đơn được
          chấm theo nội dung cũ. Sau khi lưu, các đơn cũ giữ nguyên điểm cho tới
          khi bạn chấm lại.
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="job-title">Tiêu đề tin tuyển dụng *</Label>
        <Input
          id="job-title"
          required
          minLength={5}
          maxLength={150}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ví dụ: Senior Backend Engineer (NodeJS / PostgreSQL)"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="job-location">Địa điểm *</Label>
          <Input
            id="job-location"
            required
            minLength={2}
            maxLength={100}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="TP. Hồ Chí Minh"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="job-work-mode">Hình thức *</Label>
          <select
            id="job-work-mode"
            value={workMode}
            onChange={(e) =>
              setWorkMode(e.target.value as CreateJobBodyWorkMode)
            }
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {Object.entries(WORK_MODE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="job-level">Cấp bậc *</Label>
          <select
            id="job-level"
            value={level}
            onChange={(e) => setLevel(e.target.value as CreateJobBodyLevel)}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            {Object.entries(JOB_LEVEL_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="job-salary-min">Lương tối thiểu (VND)</Label>
          <Input
            id="job-salary-min"
            type="number"
            min={0}
            max={MAX_INT32}
            value={salaryMin}
            onChange={(e) => setSalaryMin(e.target.value)}
            placeholder="Để trống = thoả thuận"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="job-salary-max">Lương tối đa (VND)</Label>
          <Input
            id="job-salary-max"
            type="number"
            min={0}
            max={MAX_INT32}
            value={salaryMax}
            onChange={(e) => setSalaryMax(e.target.value)}
            placeholder="Để trống = thoả thuận"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="job-deadline">Hạn nộp hồ sơ *</Label>
          <Input
            id="job-deadline"
            type="date"
            required
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SkillTagInput
          id="job-required-skills"
          label="Kỹ năng bắt buộc *"
          hint="Nhập kỹ năng rồi bấm Enter (VD: nodejs, sql)"
          skills={requiredSkills}
          draft={requiredDraft}
          onDraftChange={setRequiredDraft}
          onChange={setRequiredSkills}
          variant="primary"
        />
        <SkillTagInput
          id="job-nice-skills"
          label="Kỹ năng cộng điểm"
          hint="Nhập kỹ năng ưu tiên thêm (VD: docker, aws)"
          skills={niceToHaveSkills}
          draft={niceDraft}
          onDraftChange={setNiceDraft}
          onChange={setNiceToHaveSkills}
          variant="secondary"
        />
      </div>

      {overlaps.length > 0 && (
        <p role="alert" className="text-xs text-destructive">
          Trùng kỹ năng giữa 2 ô: {overlaps.join(", ")}.
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="job-description">Mô tả công việc *</Label>
        <textarea
          id="job-description"
          required
          maxLength={10000}
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả trách nhiệm, dự án và môi trường làm việc..."
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="job-requirements">Yêu cầu ứng viên *</Label>
        <textarea
          id="job-requirements"
          required
          maxLength={10000}
          rows={5}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          placeholder="Kinh nghiệm, kiến thức chuyên môn, kỹ năng mềm..."
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      {errorMsg && (
        <p role="alert" className="text-sm text-destructive">
          {errorMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Đang lưu..."
            : existing
              ? "Lưu thay đổi"
              : "Lưu tin nháp"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/recruiter/jobs">Huỷ</Link>
        </Button>
      </div>
    </form>
  );
}

export function NewJobView() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Tạo tin tuyển dụng mới</h1>
        <p className="text-sm text-muted-foreground">
          Tin mới được lưu ở trạng thái Nháp; bạn có thể kiểm tra lại rồi bấm
          Đăng tin.
        </p>
      </div>
      <JobEditorFormInner existing={null} />
    </div>
  );
}

/** Shown after saving edits that outdate existing scores (JOB-03 AC6). */
function RescoreAllOffer({ job }: { job: RecruiterJobDetail }) {
  const mutation = useApplicationsControllerRescoreJobApplications();

  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-lg border border-border p-8 text-center">
      <h1 className="text-xl font-semibold">Đã lưu tin tuyển dụng</h1>
      {mutation.isSuccess ? (
        <p role="status" className="text-sm text-muted-foreground">
          {mutation.data.queuedCount > 0
            ? `Đang chấm lại ${mutation.data.queuedCount} đơn. Điểm mới sẽ tự cập nhật trong danh sách ứng viên.`
            : "Không có đơn nào cần chấm lại."}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {job.scoredApplicationCount} đơn đã được chấm theo nội dung cũ. Bạn có
          muốn chấm lại không? Đơn đã có kết quả cuối được giữ nguyên; mỗi tin
          chấm lại tất cả được 1 lần mỗi ngày.
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {apiErrorMessage(
            mutation.error,
            "Không thể chấm lại. Vui lòng thử lại.",
          )}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {!mutation.isSuccess && (
          <Button
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ jobId: job.id })}
          >
            {mutation.isPending ? "Đang gửi..." : "Chấm lại tất cả"}
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href={`/recruiter/jobs/${job.id}/applicants`}>
            Xem ứng viên
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/recruiter/jobs">Về danh sách tin</Link>
        </Button>
      </div>
    </div>
  );
}

export function EditJobView({ jobId }: { jobId: string }) {
  const query = useMyJobsControllerGetMyJob(jobId);
  const [staleJob, setStaleJob] = useState<RecruiterJobDetail | null>(null);
  // Next keeps a left page's state (cacheComponents): show the form next time.
  useEffect(() => () => setStaleJob(null), []);

  if (staleJob) {
    return <RescoreAllOffer job={staleJob} />;
  }

  if (query.isPending) {
    return <div className="h-96 animate-pulse rounded-lg bg-muted/40" />;
  }

  if (query.isError) {
    const error: unknown = query.error;
    const isNotFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto max-w-md rounded-lg border border-border p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold">
          {isNotFound
            ? "Không tìm thấy tin tuyển dụng"
            : "Không thể tải tin tuyển dụng"}
        </h1>
        <div className="flex justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/recruiter/jobs">Quay lại danh sách tin</Link>
          </Button>
          {!isNotFound && (
            <Button onClick={() => query.refetch()}>Thử lại</Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Sửa tin tuyển dụng</h1>
        <p className="text-sm text-muted-foreground">
          Cập nhật nội dung, kỹ năng hoặc gia hạn hạn nộp hồ sơ.
        </p>
      </div>
      <JobEditorFormInner
        key={query.data.updatedAt}
        existing={query.data}
        onStaleScores={setStaleJob}
      />
    </div>
  );
}
