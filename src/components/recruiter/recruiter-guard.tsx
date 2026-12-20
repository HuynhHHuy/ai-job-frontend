"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";

/** Guards recruiter-only routes (W09–W11) with loading, login, and role states. */
export function RecruiterGuard({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const pathname = usePathname();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" />
        <div className="h-48 animate-pulse rounded-lg bg-muted/40" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-lg border border-border p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold">Cần đăng nhập</h1>
        <p className="text-sm text-muted-foreground">
          Vui lòng đăng nhập bằng tài khoản nhà tuyển dụng để tiếp tục.
        </p>
        <Button asChild>
          <Link href={`/login?next=${encodeURIComponent(pathname || "/recruiter/jobs")}`}>
            Đăng nhập
          </Link>
        </Button>
      </div>
    );
  }

  if (user.role !== "RECRUITER") {
    return (
      <div className="mx-auto max-w-md rounded-lg border border-border p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold">Không có quyền truy cập</h1>
        <p className="text-sm text-muted-foreground">
          Trang này chỉ dành cho tài khoản nhà tuyển dụng.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Quay lại tìm việc</Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
