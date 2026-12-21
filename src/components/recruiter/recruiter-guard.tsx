"use client";

import type { ReactNode } from "react";
import { RoleGuard } from "@/components/auth/role-guard";

/** Guards recruiter-only routes (W09–W11) with loading, login, and role states. */
export function RecruiterGuard({ children }: { children: ReactNode }) {
  return (
    <RoleGuard
      role="RECRUITER"
      fallbackPath="/recruiter/jobs"
      loginPrompt="Vui lòng đăng nhập bằng tài khoản nhà tuyển dụng để tiếp tục."
      forbiddenPrompt="Trang này chỉ dành cho tài khoản nhà tuyển dụng."
    >
      {children}
    </RoleGuard>
  );
}
