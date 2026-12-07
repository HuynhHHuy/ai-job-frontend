# ai-job-frontend
[![CI](https://github.com/HuynhHHuy/ai-job-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/HuynhHHuy/ai-job-frontend/actions/workflows/ci.yml)

Giao diện web của **AI Job Platform**: nền tảng tuyển dụng có AI cho ứng viên (CANDIDATE), nhà tuyển dụng (RECRUITER) và quản trị (ADMIN).

Repo này **chỉ làm UI**. Mọi logic nghiệp vụ nằm ở [ai-job-backend](https://github.com/HuynhHHuy/ai-job-backend); frontend không dùng API routes hay Server Actions để truy cập DB.

## Công nghệ

- Next.js 16 (App Router, thư mục `src/`), React 19, TypeScript
- Tailwind CSS 4
- Dự kiến: shadcn/ui, TanStack Query, client API sinh từ OpenAPI
- pnpm

## Chạy local

Yêu cầu: Node 22+, pnpm, backend đang chạy ở `http://localhost:3000`.

```bash
pnpm install
pnpm dev              # http://localhost:3001 nếu cổng 3000 đã bị backend dùng
```

## Scripts

| Lệnh | Mô tả |
|---|---|
| `pnpm dev` | Chạy dev server |
| `pnpm build` | Build production |
| `pnpm start` | Chạy bản build |
| `pnpm lint` | Lint bằng ESLint |

## Kết nối API

Backend xuất `openapi.json` qua Swagger. Frontend sinh type và client từ file đó (orval hoặc openapi-typescript) vào `src/lib/api/`, để thay đổi API ở backend bị phát hiện ngay khi build.

Kết quả AI (parse CV, chấm điểm) xử lý bất đồng bộ ở backend; frontend lấy trạng thái bằng polling.

## Cấu trúc thư mục

```
src/
├── app/             # routes (App Router)
└── lib/api/         # client API sinh tự động (dự kiến)
public/              # tài nguyên tĩnh
```

## Deploy

Dự kiến deploy lên Vercel.

## Trạng thái

Sprint 0: mới khởi tạo khung Next.js. Trang đăng nhập và tìm việc làm ở S2.
