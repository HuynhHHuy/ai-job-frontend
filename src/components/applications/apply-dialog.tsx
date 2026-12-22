"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  getApplicationsControllerListMyApplicationsQueryKey,
  useApplicationsControllerSubmitApplication,
} from "@/lib/api/generated/applications/applications";
import {
  getCvsControllerListMyCvsQueryKey,
  useCvsControllerListMyCvs,
  useCvsControllerUploadCv,
  type CvsControllerListMyCvsQueryResult,
} from "@/lib/api/generated/cvs/cvs";
import { getJobsControllerGetPublicJobQueryKey } from "@/lib/api/generated/jobs/jobs";
import { ApiError } from "@/lib/api/mutator";
import {
  AI_STATUS_META,
  CV_POLL_INTERVAL_MS,
  formatCvApiError,
  hasPendingCv,
  MAX_ACTIVE_CVS,
  validateCvPdfFile,
} from "@/lib/cvs/cv-helpers";

const MAX_COVER_LETTER = 2000;

interface ApplyDialogProps {
  jobId: string;
  jobTitle: string;
  companyName: string;
  onClose: () => void;
}

/** Apply dialog on the job page (W05, APP-01). */
export function ApplyDialog({
  jobId,
  jobTitle,
  companyName,
  onClose,
}: ApplyDialogProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [chosenCvId, setChosenCvId] = useState<string | null>(null);
  const [coverLetter, setCoverLetter] = useState("");
  const [error, setError] = useState<ReactNode>(null);

  const listQuery = useCvsControllerListMyCvs({
    query: {
      refetchInterval: (query) =>
        hasPendingCv(query.state.data?.data ?? [])
          ? CV_POLL_INTERVAL_MS
          : false,
    },
  });
  const uploadMutation = useCvsControllerUploadCv();
  const submitMutation = useApplicationsControllerSubmitApplication();

  const cvs = listQuery.data?.data ?? [];
  const selectedId = chosenCvId ?? cvs.find((cv) => cv.isDefault)?.id;
  // A CV deleted in another tab leaves nothing selected, never another CV.
  const selectedCv = cvs.find((cv) => cv.id === selectedId);
  const isLimitReached = cvs.length >= MAX_ACTIVE_CVS;
  const isBusy = uploadMutation.isPending || submitMutation.isPending;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    // Next keeps a left page mounted but hidden (cacheComponents): a dialog
    // still open there would block every click on the new page.
    return () => dialog.close();
  }, []);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setError(null);

    const invalid = validateCvPdfFile(file);
    if (invalid) {
      setError(invalid);
      input.value = "";
      return;
    }

    const listKey = getCvsControllerListMyCvsQueryKey();
    try {
      const created = await uploadMutation.mutateAsync({ data: { file } });
      // Shown and selected at once, even if the refetch below fails (APP-01 AC5).
      queryClient.setQueryData<CvsControllerListMyCvsQueryResult>(
        listKey,
        (old) => ({ data: [created, ...(old?.data ?? [])] }),
      );
      setChosenCvId(created.id);
      void queryClient.invalidateQueries({ queryKey: listKey });
    } catch (err) {
      setError(formatCvApiError(err, "Tải lên CV thất bại."));
    } finally {
      input.value = "";
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedCv || isBusy) return;
    setError(null);

    try {
      await submitMutation.mutateAsync({
        jobId,
        data: {
          cvId: selectedCv.id,
          coverLetter: coverLetter.trim() || null,
        },
      });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : null;
      if (code === "ALREADY_APPLIED") {
        setError(
          <>
            Bạn đã ứng tuyển tin này.{" "}
            <Link href="/me/applications" className="font-medium underline">
              Xem đơn ▸
            </Link>
          </>,
        );
      } else if (code === "JOB_NOT_OPEN" || code === "JOB_NOT_FOUND") {
        setError("Tin đã ngừng nhận hồ sơ.");
      } else {
        if (code === "CV_NOT_FOUND") {
          void queryClient.invalidateQueries({
            queryKey: getCvsControllerListMyCvsQueryKey(),
          });
        }
        setError(formatCvApiError(err, "Không thể nộp đơn. Vui lòng thử lại."));
      }
      return;
    }

    void queryClient.invalidateQueries({
      queryKey: getJobsControllerGetPublicJobQueryKey(jobId),
    });
    void queryClient.invalidateQueries({
      queryKey: getApplicationsControllerListMyApplicationsQueryKey(),
    });
    router.push("/me/applications?submitted=1");
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="apply-dialog-title"
      onClose={(event) => {
        // StrictMode closes and reopens it in development: not a real close.
        if (!event.currentTarget.open) onClose();
      }}
      onCancel={(event) => {
        if (isBusy) event.preventDefault();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg border border-border bg-background p-0 text-foreground backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit} className="space-y-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id="apply-dialog-title" className="text-lg font-semibold">
            Ứng tuyển: {jobTitle} — {companyName}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label="Đóng"
            disabled={isBusy}
            onClick={() => dialogRef.current?.close()}
          >
            ✕
          </Button>
        </div>

        <fieldset className="space-y-2" disabled={isBusy}>
          <legend className="text-sm font-medium">Chọn CV</legend>
          {listQuery.isPending ? (
            <div className="h-16 animate-pulse rounded-md bg-muted/50" />
          ) : listQuery.isError && !listQuery.data ? (
            <div className="space-y-2 text-sm text-destructive">
              <p>
                {formatCvApiError(
                  listQuery.error,
                  "Không thể tải danh sách CV.",
                )}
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
            <p className="text-sm text-muted-foreground">
              Bạn chưa có CV nào. Hãy tải lên một file PDF để nộp đơn.
            </p>
          ) : (
            cvs.map((cv) => (
              <label
                key={cv.id}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 text-sm has-checked:border-primary"
              >
                <input
                  type="radio"
                  name="cv"
                  className="mt-0.5"
                  checked={cv.id === selectedCv?.id}
                  onChange={() => setChosenCvId(cv.id)}
                />
                <span className="min-w-0 flex-1 break-words">
                  {cv.isDefault && <span title="CV mặc định">★ </span>}
                  {cv.fileName}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {AI_STATUS_META[cv.aiStatus].label}
                </span>
              </label>
            ))
          )}

          {selectedCv && AI_STATUS_META[selectedCv.aiStatus].isPending && (
            <p className="text-xs text-muted-foreground">
              CV đang được phân tích. Bạn vẫn nộp được; điểm phù hợp sẽ có sau.
            </p>
          )}

          {listQuery.data && (
            <div className="space-y-1 pt-1">
              <Label htmlFor="apply-cv-file">Tải CV mới lên</Label>
              <input
                id="apply-cv-file"
                type="file"
                accept="application/pdf,.pdf"
                disabled={isBusy || isLimitReached}
                onChange={(event) => void handleFileChange(event)}
                className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-solid file:border-border file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground"
              />
              <p className="text-xs text-muted-foreground">
                {uploadMutation.isPending
                  ? "Đang tải lên..."
                  : isLimitReached
                    ? `Bạn đã có ${MAX_ACTIVE_CVS} CV. Hãy xoá bớt ở trang CV của tôi để tải CV mới.`
                    : "File PDF, tối đa 5 MB."}
              </p>
            </div>
          )}
        </fieldset>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="apply-cover-letter">
              Thư giới thiệu (không bắt buộc)
            </Label>
            <span className="text-xs text-muted-foreground">
              {coverLetter.length.toLocaleString("vi-VN")} / 2.000
            </span>
          </div>
          <textarea
            id="apply-cover-letter"
            rows={5}
            maxLength={MAX_COVER_LETTER}
            value={coverLetter}
            disabled={submitMutation.isPending}
            onChange={(event) => setCoverLetter(event.target.value)}
            className="flex w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={() => dialogRef.current?.close()}
          >
            Huỷ
          </Button>
          <Button type="submit" disabled={isBusy || !selectedCv}>
            {submitMutation.isPending ? "Đang nộp..." : "Nộp đơn"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
