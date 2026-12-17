"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  JobCard,
  SearchControllerSearchJobsLevel,
  SearchControllerSearchJobsSort,
  SearchControllerSearchJobsWorkMode,
} from "@/lib/api/generated/model";
import { useSearchControllerSearchJobs } from "@/lib/api/generated/search/search";
import {
  buildJobSearchQuery,
  formatDateVi,
  formatSalary,
  JOB_LEVEL_LABELS,
  parseJobSearchParams,
  WORK_MODE_LABELS,
} from "@/lib/jobs/format";

function JobResultCard({ job }: { job: JobCard }) {
  return (
    <Link
      href={`/jobs/${job.id}`}
      className="group flex flex-col justify-between gap-3 rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/50"
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold leading-snug group-hover:text-primary">
              {job.title}
            </h2>
            <p className="text-sm text-muted-foreground">{job.company.name}</p>
          </div>
          <span className="shrink-0 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span className="rounded bg-muted px-2 py-0.5">{job.location}</span>
          <span className="rounded bg-muted px-2 py-0.5">
            {WORK_MODE_LABELS[job.workMode]}
          </span>
          <span className="rounded bg-muted px-2 py-0.5">
            {JOB_LEVEL_LABELS[job.level]}
          </span>
        </div>

        {job.requiredSkills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {job.requiredSkills.slice(0, 6).map((skill) => (
              <span
                key={skill}
                className="rounded-full border border-border px-2.5 py-0.5 text-xs"
              >
                {skill}
              </span>
            ))}
            {job.requiredSkills.length > 6 && (
              <span className="px-1 text-xs text-muted-foreground">
                +{job.requiredSkills.length - 6}
              </span>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Hạn nộp: {formatDateVi(job.deadline)}
      </p>
    </Link>
  );
}

export function JobSearchView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = parseJobSearchParams(searchParams);

  const [qInput, setQInput] = useState(params.q ?? "");
  const [locationInput, setLocationInput] = useState(params.location ?? "");
  const [workModeInput, setWorkModeInput] = useState<string>(
    params.workMode ?? "",
  );
  const [levelInput, setLevelInput] = useState<string>(params.level ?? "");
  const [salaryMinInput, setSalaryMinInput] = useState(
    params.salaryMin !== undefined ? String(params.salaryMin) : "",
  );
  const [salaryMaxInput, setSalaryMaxInput] = useState(
    params.salaryMax !== undefined ? String(params.salaryMax) : "",
  );
  const [sortInput, setSortInput] = useState<SearchControllerSearchJobsSort>(
    params.sort ?? "newest",
  );

  const query = useSearchControllerSearchJobs(params);

  function pushParams(next: typeof params) {
    router.replace(buildJobSearchQuery(next), { scroll: false });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const minVal = salaryMinInput.trim()
      ? Number.parseInt(salaryMinInput.trim(), 10)
      : undefined;
    const maxVal = salaryMaxInput.trim()
      ? Number.parseInt(salaryMaxInput.trim(), 10)
      : undefined;

    pushParams({
      q: qInput.trim() || undefined,
      location: locationInput.trim() || undefined,
      workMode: (workModeInput || undefined) as
        | SearchControllerSearchJobsWorkMode
        | undefined,
      level: (levelInput || undefined) as
        | SearchControllerSearchJobsLevel
        | undefined,
      salaryMin: Number.isFinite(minVal) && (minVal ?? -1) >= 0 ? minVal : undefined,
      salaryMax: Number.isFinite(maxVal) && (maxVal ?? -1) >= 0 ? maxVal : undefined,
      sort: sortInput,
      page: 1,
      pageSize: params.pageSize,
    });
  }

  function handleReset() {
    setQInput("");
    setLocationInput("");
    setWorkModeInput("");
    setLevelInput("");
    setSalaryMinInput("");
    setSalaryMaxInput("");
    setSortInput("newest");
    router.replace("/", { scroll: false });
  }

  const total = query.data?.meta.total ?? 0;
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 12;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Tìm việc làm IT
        </h1>
        <p className="text-sm text-muted-foreground">
          Tìm kiếm theo tiêu đề, kỹ năng, địa điểm, hình thức làm việc và mức
          lương.
        </p>
      </section>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-border bg-card p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="search-q">Từ khoá / Kỹ năng</Label>
            <Input
              id="search-q"
              placeholder="Ví dụ: Backend, NodeJS, React..."
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="search-location">Địa điểm</Label>
            <Input
              id="search-location"
              placeholder="Hồ Chí Minh, Hà Nội..."
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="search-sort">Sắp xếp</Label>
            <select
              id="search-sort"
              value={sortInput}
              onChange={(e) =>
                setSortInput(e.target.value as SearchControllerSearchJobsSort)
              }
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="newest">Mới nhất</option>
              <option value="salary">Lương cao nhất</option>
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="search-work-mode">Hình thức</Label>
            <select
              id="search-work-mode"
              value={workModeInput}
              onChange={(e) => setWorkModeInput(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="">Tất cả</option>
              {Object.entries(WORK_MODE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="search-level">Cấp bậc</Label>
            <select
              id="search-level"
              value={levelInput}
              onChange={(e) => setLevelInput(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="">Tất cả</option>
              {Object.entries(JOB_LEVEL_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="search-salary-min">Lương tối thiểu</Label>
            <Input
              id="search-salary-min"
              type="number"
              min={0}
              placeholder="VD: 15000000"
              value={salaryMinInput}
              onChange={(e) => setSalaryMinInput(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="search-salary-max">Lương tối đa</Label>
            <Input
              id="search-salary-max"
              type="number"
              min={0}
              placeholder="VD: 40000000"
              value={salaryMaxInput}
              onChange={(e) => setSalaryMaxInput(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit">Tìm kiếm</Button>
          <Button type="button" variant="outline" onClick={handleReset}>
            Xoá bộ lọc
          </Button>
        </div>
      </form>

      {query.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-lg border border-border bg-muted/40"
            />
          ))}
        </div>
      ) : query.isError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
          <p className="text-sm text-destructive">
            Không thể tải danh sách tin tuyển dụng. Vui lòng thử lại.
          </p>
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : query.data.data.length === 0 ? (
        <div className="rounded-lg border border-border p-10 text-center space-y-2">
          <p className="font-medium">Không tìm thấy tin tuyển dụng phù hợp</p>
          <p className="text-sm text-muted-foreground">
            Hãy thử nới lỏng từ khoá hoặc bộ lọc.
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Tìm thấy <strong className="text-foreground">{total}</strong> tin
            tuyển dụng
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            {query.data.data.map((job) => (
              <JobResultCard key={job.id} job={job} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => pushParams({ ...params, page: page - 1 })}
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
                onClick={() => pushParams({ ...params, page: page + 1 })}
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
