"use client";

import type { ReactNode } from "react";
import { RoleGuard } from "@/components/auth/role-guard";

/** Guards candidate-only routes (W04–W07) with loading, login, and role states. */
export function CandidateGuard({ children }: { children: ReactNode }) {
  return (
    <RoleGuard
      role="CANDIDATE"
      fallbackPath="/cvs"
      loginPrompt="Vui lòng đăng nhập bằng tài khoản ứng viên để tiếp tục."
      forbiddenPrompt="Trang này chỉ dành cho tài khoản ứng viên."
    >
      {children}
    </RoleGuard>
  );
}
