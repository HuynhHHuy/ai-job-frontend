"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  cvsControllerGetDownloadUrl,
  getCvsControllerGetMyCvQueryKey,
  getCvsControllerListMyCvsQueryKey,
  useCvsControllerDeleteMyCv,
  useCvsControllerListMyCvs,
  useCvsControllerReparseCv,
  useCvsControllerSetDefaultCv,
  useCvsControllerUploadCv,
} from "@/lib/api/generated/cvs/cvs";
import type { CvSummary } from "@/lib/api/generated/model";
import {
  AI_STATUS_META,
  CV_POLL_INTERVAL_MS,
  formatCvApiError,
  formatFileSize,
  hasPendingCv,
  MAX_ACTIVE_CVS,
  validateCvPdfFile,
} from "@/lib/cvs/cv-helpers";
import { CvDetailPanel } from "./cv-detail-panel";

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Candidate CV upload & management view (W04/W05, CV-01, CV-02, ADR-007 polling). */
export function MyCvsView() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [expandedCvId, setExpandedCvId] = useState<string | null>(null);
  const [busyCvId, setBusyCvId] = useState<string | null>(null);

  const listQuery = useCvsControllerListMyCvs({
    query: {
      refetchInterval: (query) =>
        hasPendingCv(query.state.data?.data ?? [])
          ? CV_POLL_INTERVAL_MS
          : false,
    },
  });

  const uploadMutation = useCvsControllerUploadCv();
  const setDefaultMutation = useCvsControllerSetDefaultCv();
  const deleteMutation = useCvsControllerDeleteMyCv();
  const reparseMutation = useCvsControllerReparseCv();

  const cvs = listQuery.data?.data ?? [];
  const isLimitReached = cvs.length >= MAX_ACTIVE_CVS;
  const isPolling = hasPendingCv(cvs);

  async function invalidateCvList() {
    await queryClient.invalidateQueries({
      queryKey: getCvsControllerListMyCvsQueryKey(),
    });
  }

  async function handleFileUpload(file: File) {
    setBannerError(null);
    setBannerSuccess(null);

    if (isLimitReached) {
      setBannerError(
        `Bạn đã đạt giới hạn tối đa ${MAX_ACTIVE_CVS} CV. Hãy xoá bớt CV cũ trước khi tải lên.`,
      );
      return;
    }

    const validationError = validateCvPdfFile(file);
    if (validationError) {
      setBannerError(validationError);
      return;
    }

    try {
      const created = await uploadMutation.mutateAsync({ data: { file } });
      await invalidateCvList();
      setBannerSuccess(
        `Đã tải lên "${created.fileName}". Hệ thống AI đang phân tích nội dung CV...`,
      );
    } catch (error) {
      setBannerError(formatCvApiError(error, "Tải lên CV thất bại."));
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      void handleFileUpload(file);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (uploadMutation.isPending || isLimitReached) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleFileUpload(file);
    }
  }

  async function handleSetDefault(cv: CvSummary) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyCvId(cv.id);
    try {
      await setDefaultMutation.mutateAsync({
        id: cv.id,
        data: { isDefault: true },
      });
      await invalidateCvList();
      setBannerSuccess(`Đã đặt "${cv.fileName}" làm CV mặc định.`);
    } catch (error) {
      setBannerError(
        formatCvApiError(error, "Không thể đặt CV mặc định."),
      );
    } finally {
      setBusyCvId((curr) => (curr === cv.id ? null : curr));
    }
  }

  async function handleDownload(cv: CvSummary) {
    setBannerError(null);
    setBusyCvId(cv.id);
    // Open tab synchronously within click gesture so popup blockers do not block it.
    const popup = window.open("", "_blank");
    if (popup) {
      popup.opener = null;
    }
    try {
      const { url } = await cvsControllerGetDownloadUrl(cv.id);
      if (popup) {
        popup.location.href = url;
      } else {
        window.location.assign(url);
      }
    } catch (error) {
      popup?.close();
      setBannerError(formatCvApiError(error, "Không thể lấy link tải CV."));
    } finally {
      setBusyCvId((curr) => (curr === cv.id ? null : curr));
    }
  }

  async function handleReparse(cv: CvSummary) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyCvId(cv.id);
    try {
      await reparseMutation.mutateAsync({ id: cv.id });
      await Promise.all([
        invalidateCvList(),
        queryClient.invalidateQueries({
          queryKey: getCvsControllerGetMyCvQueryKey(cv.id),
        }),
      ]);
      setBannerSuccess(
        `Đã gửi yêu cầu phân tích lại "${cv.fileName}". Kết quả sẽ tự động cập nhật.`,
      );
    } catch (error) {
      setBannerError(formatCvApiError(error, "Không thể phân tích lại CV."));
    } finally {
      setBusyCvId((curr) => (curr === cv.id ? null : curr));
    }
  }

  async function handleDelete(cv: CvSummary) {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xoá CV "${cv.fileName}"? Nếu CV đã dùng để nộp đơn, nhà tuyển dụng vẫn xem được trong đơn đó.`,
    );
    if (!confirmed) return;

    setBannerError(null);
    setBannerSuccess(null);
    setBusyCvId(cv.id);
    try {
      await deleteMutation.mutateAsync({ id: cv.id });
      if (expandedCvId === cv.id) {
        setExpandedCvId(null);
      }
      await invalidateCvList();
      setBannerSuccess(`Đã xoá CV "${cv.fileName}".`);
    } catch (error) {
      setBannerError(formatCvApiError(error, "Không thể xoá CV."));
    } finally {
      setBusyCvId((curr) => (curr === cv.id ? null : curr));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">CV của tôi</h1>
          <p className="text-sm text-muted-foreground">
            Tải lên tối đa {MAX_ACTIVE_CVS} CV định dạng PDF (≤ 5 MB). AI sẽ tự
            động trích xuất kỹ năng và kinh nghiệm để chấm mức phù hợp khi ứng
            tuyển.
          </p>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
          {cvs.length}/{MAX_ACTIVE_CVS} CV
        </span>
      </div>

      {/* Upload dropzone (W04) */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!uploadMutation.isPending && !isLimitReached) {
            setIsDragging(true);
          }
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border bg-muted/10"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={handleInputChange}
          disabled={uploadMutation.isPending || isLimitReached}
        />
        <p className="text-sm font-medium">
          {isLimitReached
            ? `Bạn đã đạt tối đa ${MAX_ACTIVE_CVS} CV`
            : "Kéo thả file PDF vào đây hoặc chọn từ máy tính"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Chỉ hỗ trợ PDF có văn bản (không phải ảnh scan), tối đa 5 MB.
        </p>
        <div className="mt-4">
          <Button
            type="button"
            disabled={uploadMutation.isPending || isLimitReached}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploadMutation.isPending ? "Đang tải lên..." : "Chọn file PDF"}
          </Button>
        </div>
      </div>

      {bannerError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {bannerError}
        </div>
      )}

      {bannerSuccess && (
        <div
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {bannerSuccess}
        </div>
      )}

      {isPolling && (
        <p className="text-xs text-muted-foreground">
          Đang tự động cập nhật trạng thái phân tích AI...
        </p>
      )}

      {/* CV list (W05) */}
      {listQuery.isLoading ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-lg bg-muted/40" />
          <div className="h-24 animate-pulse rounded-lg bg-muted/40" />
        </div>
      ) : listQuery.isError && !listQuery.data ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
          <p className="text-sm text-destructive">
            {formatCvApiError(listQuery.error, "Không thể tải danh sách CV.")}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void listQuery.refetch()}
          >
            Thử lại
          </Button>
        </div>
      ) : cvs.length === 0 ? (
        <div className="rounded-lg border border-border p-10 text-center text-sm text-muted-foreground">
          Bạn chưa tải lên CV nào. Hãy chọn file PDF ở trên để bắt đầu.
        </div>
      ) : (
        <ul className="space-y-3">
          {cvs.map((cv) => {
            const statusMeta = AI_STATUS_META[cv.aiStatus];
            const isAnyBusy = busyCvId !== null;
            const isExpanded = expandedCvId === cv.id;

            return (
              <li
                key={cv.id}
                className="rounded-lg border border-border bg-background p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium break-all">
                        {cv.fileName}
                      </span>
                      {cv.isDefault && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                          Mặc định
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusMeta.className} ${
                          statusMeta.isPending ? "animate-pulse" : ""
                        }`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(cv.fileSize)} · Tải lên{" "}
                      {formatDate(cv.createdAt)}
                    </p>
                    {cv.aiStatus === "FAILED" && cv.aiError && (
                      <p className="text-xs text-red-700">
                        Lý do: {cv.aiError.message}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedCvId(isExpanded ? null : cv.id)
                      }
                    >
                      {isExpanded ? "Ẩn chi tiết" : "Xem chi tiết"}
                    </Button>
                    {!cv.isDefault && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isAnyBusy}
                        onClick={() => void handleSetDefault(cv)}
                      >
                        Đặt mặc định
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isAnyBusy}
                      onClick={() => void handleDownload(cv)}
                    >
                      Tải xuống
                    </Button>
                    {cv.canReparse && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isAnyBusy}
                        onClick={() => void handleReparse(cv)}
                      >
                        Phân tích lại
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isAnyBusy}
                      onClick={() => void handleDelete(cv)}
                    >
                      Xoá
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <CvDetailPanel cvId={cv.id} aiStatus={cv.aiStatus} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
