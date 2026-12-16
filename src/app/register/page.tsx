"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthControllerRegister } from "@/lib/api/generated/auth/auth";
import type { RegisterBodyRole } from "@/lib/api/generated/model";
import { ApiError } from "@/lib/api/mutator";
import { useAuth } from "@/lib/auth/auth-context";

const VISIBLE_FIELDS = new Set(["fullName", "email", "password"]);

export default function RegisterPage() {
  const router = useRouter();
  const { user, isLoading, setSession } = useAuth();
  const registerMutation = useAuthControllerRegister();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/");
    }
  }, [isLoading, user, router]);

  const [role, setRole] = useState<RegisterBodyRole>("CANDIDATE");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [emailTaken, setEmailTaken] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setEmailTaken(false);
    setFormError(null);

    try {
      const auth = await registerMutation.mutateAsync({
        data: {
          role,
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        },
      });
      setSession(auth);
      router.push("/");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "EMAIL_ALREADY_EXISTS") {
          setEmailTaken(true);
        } else if (err.code === "VALIDATION_ERROR" && err.details.length > 0) {
          const nextErrors: Record<string, string> = {};
          let fallbackError: string | null = null;
          for (const detail of err.details) {
            if (VISIBLE_FIELDS.has(detail.field)) {
              if (!nextErrors[detail.field]) {
                nextErrors[detail.field] = detail.message;
              }
            } else if (!fallbackError) {
              fallbackError = detail.message;
            }
          }
          setFieldErrors(nextErrors);
          if (fallbackError || Object.keys(nextErrors).length === 0) {
            setFormError(fallbackError ?? err.message);
          }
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
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Đăng ký</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Tôi là:</legend>
          <div className="flex gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="role"
                value="CANDIDATE"
                checked={role === "CANDIDATE"}
                onChange={() => setRole("CANDIDATE")}
              />
              Người tìm việc
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name="role"
                value="RECRUITER"
                checked={role === "RECRUITER"}
                onChange={() => setRole("RECRUITER")}
              />
              Nhà tuyển dụng
            </label>
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="fullName">Họ tên</Label>
          <Input
            id="fullName"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nguyễn Văn Minh"
          />
          {fieldErrors.fullName && (
            <p className="text-xs text-destructive">{fieldErrors.fullName}</p>
          )}
        </div>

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
          {emailTaken && (
            <p className="text-xs text-destructive">
              Email đã được đăng ký{" "}
              <Link href="/login" className="font-medium underline">
                ▸ Đăng nhập
              </Link>
            </p>
          )}
          {fieldErrors.email && (
            <p className="text-xs text-destructive">{fieldErrors.email}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Mật khẩu</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            ≥ 8 ký tự, có chữ và số
          </p>
          {fieldErrors.password && (
            <p className="text-xs text-destructive">{fieldErrors.password}</p>
          )}
        </div>

        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}

        <Button
          type="submit"
          className="w-full"
          disabled={registerMutation.isPending}
        >
          {registerMutation.isPending ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-medium text-foreground underline">
          Đăng nhập ▸
        </Link>
      </p>
    </div>
  );
}
