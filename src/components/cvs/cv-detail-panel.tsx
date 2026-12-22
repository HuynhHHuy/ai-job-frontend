"use client";

import { useEffect } from "react";
import { useCvsControllerGetMyCv } from "@/lib/api/generated/cvs/cvs";
import type { ParsedCv } from "@/lib/api/generated/model";
import { formatCvApiError, type CvAiStatus } from "@/lib/cvs/cv-helpers";

interface CvDetailPanelProps {
  cvId: string;
  aiStatus: CvAiStatus;
}

/** Expandable panel displaying structured AI-extracted CV fields (AI-01 AC1). */
export function CvDetailPanel({ cvId, aiStatus }: CvDetailPanelProps) {
  const { data, isLoading, isError, error, refetch } = useCvsControllerGetMyCv(
    cvId,
    { query: { retry: false } },
  );

  // Refetch detail only when list polling observes a newer aiStatus than cached detail.
  useEffect(() => {
    if (data && data.aiStatus !== aiStatus) {
      void refetch();
    }
  }, [aiStatus, data, refetch]);

  if (isLoading) {
    return (
      <div className="mt-4 rounded-md border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        Đang tải nội dung đã trích xuất...
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {formatCvApiError(error, "Không thể tải chi tiết CV.")}
      </div>
    );
  }

  if (!data) return null;

  if (data.aiStatus === "PENDING" || data.aiStatus === "PROCESSING") {
    return (
      <div className="mt-4 rounded-md border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        Hệ thống AI đang phân tích nội dung CV của bạn. Kết quả sẽ tự động hiển
        thị khi hoàn tất.
      </div>
    );
  }

  if (data.aiStatus === "FAILED" || !data.parsed) {
    return (
      <div className="mt-4 rounded-md border border-red-200 bg-red-50/50 p-4 text-sm text-red-800">
        {data.aiError?.message ??
          "Chưa có dữ liệu trích xuất cho CV này. Bạn có thể bấm Phân tích lại nếu được hỗ trợ."}
      </div>
    );
  }

  return <ParsedCvDetails parsed={data.parsed} />;
}

/** Fields the AI extracted from a CV (AI-01 AC1); shared by W04 and W13. */
export function ParsedCvDetails({ parsed }: { parsed: ParsedCv }) {
  return (
    <div className="mt-4 space-y-4 rounded-md border border-border bg-muted/20 p-4 text-sm">
      <div className="grid gap-2 sm:grid-cols-2">
        {parsed.fullName && (
          <div>
            <span className="text-muted-foreground">Họ tên: </span>
            <span className="font-medium">{parsed.fullName}</span>
          </div>
        )}
        {parsed.email && (
          <div>
            <span className="text-muted-foreground">Email: </span>
            <span>{parsed.email}</span>
          </div>
        )}
        {parsed.phone && (
          <div>
            <span className="text-muted-foreground">Số điện thoại: </span>
            <span>{parsed.phone}</span>
          </div>
        )}
        {parsed.totalYearsExperience !== null && (
          <div>
            <span className="text-muted-foreground">Kinh nghiệm: </span>
            <span className="font-medium">
              {parsed.totalYearsExperience} năm
            </span>
          </div>
        )}
      </div>

      {parsed.summary && (
        <div>
          <h4 className="font-medium text-foreground">Tóm tắt</h4>
          <p className="mt-1 whitespace-pre-line text-muted-foreground">
            {parsed.summary}
          </p>
        </div>
      )}

      {parsed.skills.length > 0 && (
        <div>
          <h4 className="font-medium text-foreground">Kỹ năng</h4>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {parsed.skills.map((skill, idx) => (
              <span
                key={`${skill}-${idx}`}
                className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {parsed.experiences.length > 0 && (
        <div>
          <h4 className="font-medium text-foreground">Kinh nghiệm làm việc</h4>
          <ul className="mt-1.5 space-y-2">
            {parsed.experiences.map((exp, idx) => (
              <li
                key={`${exp.company}-${exp.title}-${idx}`}
                className="rounded border border-border bg-background p-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {exp.title} — {exp.company}
                  </span>
                  {(exp.startDate || exp.endDate) && (
                    <span className="text-xs text-muted-foreground">
                      {exp.startDate ?? "?"} – {exp.endDate ?? "Hiện tại"}
                    </span>
                  )}
                </div>
                {exp.description && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {exp.description}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {parsed.education.length > 0 && (
        <div>
          <h4 className="font-medium text-foreground">Học vấn</h4>
          <ul className="mt-1.5 space-y-1.5">
            {parsed.education.map((edu, idx) => (
              <li
                key={`${edu.school}-${idx}`}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded border border-border bg-background px-2.5 py-1.5"
              >
                <span>
                  <span className="font-medium">{edu.school}</span>
                  {(edu.degree || edu.major) && (
                    <span className="text-muted-foreground">
                      {" "}
                      · {[edu.degree, edu.major].filter(Boolean).join(" - ")}
                    </span>
                  )}
                </span>
                {(edu.startDate || edu.endDate) && (
                  <span className="text-xs text-muted-foreground">
                    {edu.startDate ?? "?"} – {edu.endDate ?? "?"}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(parsed.certifications.length > 0 || parsed.languages.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {parsed.certifications.length > 0 && (
            <div>
              <h4 className="font-medium text-foreground">Chứng chỉ</h4>
              <p className="mt-1 text-muted-foreground">
                {parsed.certifications.join(", ")}
              </p>
            </div>
          )}
          {parsed.languages.length > 0 && (
            <div>
              <h4 className="font-medium text-foreground">Ngoại ngữ</h4>
              <p className="mt-1 text-muted-foreground">
                {parsed.languages.join(", ")}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
