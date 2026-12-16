"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthControllerLogin } from "@/lib/api/generated/auth/auth";
import { ApiError } from "@/lib/api/mutator";
import { useAuth } from "@/lib/auth/auth-context";

function safeRedirectPath(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    return next;
  }
  return "/";
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, setSession } = useAuth();
  const loginMutation = useAuthControllerLogin();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(safeRedirectPath(searchParams.get("next")));
    }
  }, [isLoading, user, router, searchParams]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    try {
      const auth = await loginMutation.mutateAsync({
        data: { email: email.trim(), password },
      });
      setSession(auth);
      router.push(safeRedirectPath(searchParams.get("next")));
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "TOO_MANY_LOGIN_ATTEMPTS") {
          setFormError("Thử lại sau 15 phút");
        } else if (err.code === "ACCOUNT_LOCKED") {
          setFormError("Tài khoản đã bị khoá");
        } else if (err.code === "INVALID_CREDENTIALS") {
          setFormError("Email hoặc mật khẩu không đúng");
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
      }
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-lg border border-border bg-background p-6">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Đăng nhập</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@example.com"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Mật khẩu</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}

        <Button
          type="submit"
          className="w-full"
          disabled={loginMutation.isPending}
        >
          {loginMutation.isPending ? "Đang đăng nhập..." : "Đăng nhập"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-medium text-foreground underline">
          Đăng ký ▸
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
