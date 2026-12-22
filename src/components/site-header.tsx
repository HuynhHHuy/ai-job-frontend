"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";

const ROLE_LABELS = {
  CANDIDATE: "Ứng viên",
  RECRUITER: "Nhà tuyển dụng",
  ADMIN: "Quản trị",
} as const;

export function SiteHeader() {
  const { user, isLoading, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
        <Link href="/" className="font-semibold tracking-tight">
          AI Job Platform
        </Link>
        <nav className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/">Tìm việc</Link>
          </Button>
          {user?.role === "CANDIDATE" && (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/cvs">CV của tôi</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/me/applications">Đơn của tôi</Link>
              </Button>
            </>
          )}
          {user?.role === "RECRUITER" && (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/recruiter/jobs">Tin của tôi</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/recruiter/company">Công ty</Link>
              </Button>
            </>
          )}
          {isLoading ? (
            <span className="h-8 w-24 rounded-md bg-muted animate-pulse" />
          ) : user ? (
            <>
              <span className="hidden text-sm text-muted-foreground sm:inline">
                {user.fullName}{" "}
                <span className="text-xs">({ROLE_LABELS[user.role]})</span>
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? "Đang thoát..." : "Đăng xuất"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href="/login">Đăng nhập</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/register">Đăng ký</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
