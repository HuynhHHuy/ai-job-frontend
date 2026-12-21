"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";

interface RoleGuardProps {
  role: "CANDIDATE" | "RECRUITER" | "ADMIN";
  fallbackPath: string;
  loginPrompt: string;
  forbiddenPrompt: string;
  children: ReactNode;
}

/** Shared client route guard handling auth loading, login redirect, and role check. */
export function RoleGuard({
  role,
  fallbackPath,
  loginPrompt,
  forbiddenPrompt,
  children,
}: RoleGuardProps) {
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
        <p className="text-sm text-muted-foreground">{loginPrompt}</p>
        <Button asChild>
          <Link
            href={`/login?next=${encodeURIComponent(pathname || fallbackPath)}`}
          >
            Đăng nhập
          </Link>
        </Button>
      </div>
    );
  }

  if (user.role !== role) {
    return (
      <div className="mx-auto max-w-md rounded-lg border border-border p-8 text-center space-y-4">
        <h1 className="text-xl font-semibold">Không có quyền truy cập</h1>
        <p className="text-sm text-muted-foreground">{forbiddenPrompt}</p>
        <Button asChild variant="outline">
          <Link href="/">Quay lại tìm việc</Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
