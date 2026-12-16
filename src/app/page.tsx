import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center gap-6 py-16 text-center">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        Tìm đúng việc, sàng lọc đúng người với AI
      </h1>
      <p className="text-base text-muted-foreground">
        Nền tảng tuyển dụng hỗ trợ phân tích CV, chấm mức phù hợp và tìm việc
        theo ngữ nghĩa.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/register">Bắt đầu ngay</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/login">Đăng nhập</Link>
        </Button>
      </div>
    </section>
  );
}
