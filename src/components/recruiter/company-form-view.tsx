"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getCompaniesControllerGetMyCompanyQueryKey,
  useCompaniesControllerCreateMyCompany,
  useCompaniesControllerGetMyCompany,
  useCompaniesControllerUpdateMyCompany,
} from "@/lib/api/generated/companies/companies";
import type { Company, CompanySize } from "@/lib/api/generated/model";
import { ApiError } from "@/lib/api/mutator";
import { COMPANY_SIZE_LABELS } from "@/lib/jobs/format";

function CompanyEditorForm({
  existing,
  onSaved,
}: {
  existing: Company | null;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [size, setSize] = useState<string>(existing?.size ?? "");
  const [address, setAddress] = useState(existing?.address ?? "");
  const [website, setWebsite] = useState(existing?.website ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useCompaniesControllerCreateMyCompany();
  const updateMutation = useCompaniesControllerUpdateMyCompany();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const payload = {
      name: name.trim(),
      size: (size || null) as CompanySize | null,
      address: address.trim() || null,
      website: website.trim() || null,
      description: description.trim() || null,
    };

    try {
      if (existing) {
        await updateMutation.mutateAsync({ data: payload });
        onSaved("Đã cập nhật thông tin công ty.");
      } else {
        await createMutation.mutateAsync({ data: payload });
        onSaved("Đã tạo hồ sơ công ty thành công.");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        const firstDetail = err.details?.[0]?.message;
        setErrorMsg(firstDetail ? `${err.message}: ${firstDetail}` : err.message);
      } else {
        setErrorMsg("Không thể lưu thông tin công ty. Vui lòng thử lại.");
      }
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-border bg-card p-6"
    >
      <div className="space-y-1.5">
        <Label htmlFor="company-name">Tên công ty *</Label>
        <Input
          id="company-name"
          required
          minLength={2}
          maxLength={150}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ví dụ: Công ty TNHH Công nghệ ABC"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="company-size">Quy mô</Label>
          <select
            id="company-size"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Chưa chọn</option>
            {Object.entries(COMPANY_SIZE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="company-website">Website</Label>
          <Input
            id="company-website"
            type="url"
            maxLength={255}
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://company.vn"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="company-address">Địa chỉ</Label>
        <Input
          id="company-address"
          maxLength={255}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Quận 1, TP. Hồ Chí Minh"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="company-description">Giới thiệu công ty</Label>
        <textarea
          id="company-description"
          rows={5}
          maxLength={5000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả lĩnh vực hoạt động, văn hoá và sản phẩm của công ty..."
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
              : "Tạo hồ sơ công ty"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/recruiter/jobs">Đến danh sách tin tuyển dụng</Link>
        </Button>
      </div>
    </form>
  );
}

export function CompanyFormView() {
  const queryClient = useQueryClient();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const query = useCompaniesControllerGetMyCompany({
    query: { retry: false },
  });

  if (query.isPending) {
    return <div className="h-64 animate-pulse rounded-lg bg-muted/40" />;
  }

  const error: unknown = query.error;
  const isNotFound = error instanceof ApiError && error.status === 404;

  if (query.isError && !isNotFound) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
        <p className="text-sm text-destructive">
          Không thể tải hồ sơ công ty. Vui lòng thử lại.
        </p>
        <Button variant="outline" size="sm" onClick={() => query.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }

  const existing = isNotFound ? null : (query.data ?? null);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Hồ sơ công ty</h1>
        <p className="text-sm text-muted-foreground">
          {existing
            ? "Cập nhật thông tin doanh nghiệp hiển thị trên các tin tuyển dụng."
            : "Tạo hồ sơ công ty trước khi đăng tin tuyển dụng đầu tiên."}
        </p>
      </div>

      {savedMsg && (
        <p
          role="status"
          className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {savedMsg}
        </p>
      )}

      <CompanyEditorForm
        key={existing?.updatedAt ?? "new"}
        existing={existing}
        onSaved={(message) => {
          setSavedMsg(message);
          void queryClient.invalidateQueries({
            queryKey: getCompaniesControllerGetMyCompanyQueryKey(),
          });
        }}
      />
    </div>
  );
}
