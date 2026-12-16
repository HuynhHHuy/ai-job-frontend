# AI Job Platform — Frontend

[![CI](https://github.com/HuynhHHuy/ai-job-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/HuynhHHuy/ai-job-frontend/actions/workflows/ci.yml)

Giao diện web của **AI Job Platform**, nền tảng tuyển dụng dùng AI để rút ngắn khâu sàng lọc hồ sơ và giúp ứng viên tìm đúng việc.

| Repo | Vai trò |
|---|---|
| [ai-job-backend](https://github.com/HuynhHHuy/ai-job-backend) | API REST, worker xử lý AI, logic nghiệp vụ. **Mô tả đầy đủ vấn đề và giải pháp ở README của repo này** |
| **ai-job-frontend** | Giao diện web |
| [ai-job-infra](https://github.com/HuynhHHuy/ai-job-infra) | Môi trường chạy local (Docker Compose), cấu hình deploy |

Tài liệu dự án (yêu cầu, thiết kế, kế hoạch, wireframe) nằm ở [`ai-job-backend/docs`](https://github.com/HuynhHHuy/ai-job-backend/tree/main/docs); ADR riêng của frontend ở [`docs/adr/`](docs/adr/).

## Vấn đề và giải pháp

Nhà tuyển dụng mất nhiều giờ đọc thủ công hàng trăm CV cho mỗi tin, đánh giá thiếu nhất quán và theo dõi ứng viên bằng bảng tính. Ứng viên tìm theo từ khoá dễ bỏ sót việc phù hợp, không biết CV còn thiếu gì và hiếm khi nhận được phản hồi.

Giao diện phục vụ ba vai trò:

| Vai trò | Màn hình chính |
|---|---|
| Ứng viên | Tìm việc theo từ khoá hoặc mô tả tự nhiên, "việc hợp với CV của tôi", quản lý CV, nộp đơn, theo dõi trạng thái đơn, gợi ý sửa CV |
| Nhà tuyển dụng | Quản lý công ty và tin tuyển dụng, danh sách ứng viên xếp theo điểm AI kèm giải thích, chi tiết đơn, thao tác hàng loạt, chia sẻ danh sách rút gọn |
| Quản trị | Quản lý người dùng, kiểm duyệt tin, thống kê |

## Nguyên tắc thiết kế

- **Chỉ làm UI.** Mọi logic nghiệp vụ nằm ở backend; frontend không có API routes hay Server Actions, chỉ gọi thẳng API.
- **Phiên đăng nhập:** web (`app.<domain>`) và API (`api.<domain>`) dùng chung tên miền, nên refresh token nằm trong cookie `httpOnly` do API đặt; access token chỉ giữ trong bộ nhớ, làm mới bằng cách gọi `/auth/refresh` với `credentials: 'include'`.
- **API có kiểu chặt chẽ:** type, client và hook TanStack Query sinh tự động từ `openapi.json` của backend bằng orval vào `src/lib/api/`, nên thay đổi API bị phát hiện ngay khi build.
- **Kết quả AI xử lý bất đồng bộ** ở backend; giao diện hiển thị trạng thái và cập nhật bằng polling.

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Framework | Next.js (App Router), React, TypeScript |
| Giao diện | Tailwind CSS, shadcn/ui |
| Dữ liệu | TanStack Query, client và hook sinh từ OpenAPI bằng orval |
| Chất lượng | ESLint, kiểm tra kiểu với `tsc`, GitHub Actions |
| Triển khai | Vercel (tên miền `app.<domain>`) |

## Chạy local

Yêu cầu: Node 22+, pnpm, backend đang chạy ở `http://localhost:3000`. Tạo file `.env.local` với các biến ở bảng dưới, sau đó:

```bash
pnpm install
pnpm dev                     # http://localhost:3001 (backend dùng cổng 3000)
```

| Biến môi trường | Ví dụ | Dùng cho |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000/api/v1` | Trình duyệt gọi API (kèm `Authorization: Bearer` và cookie refresh) |

Backend cần cho phép CORS từ `http://localhost:3001` kèm `credentials`.

## Scripts

| Lệnh | Mô tả |
|---|---|
| `pnpm dev` | Chạy dev server ở cổng 3001 |
| `pnpm build` | Build production |
| `pnpm start` | Chạy bản build |
| `pnpm lint` | Lint bằng ESLint |
| `pnpm typecheck` | Sinh type cho route rồi kiểm tra kiểu |
| `pnpm gen:api` | Sinh client và hook TanStack Query từ `../ai-job-backend/openapi.json` bằng orval |

## Cấu trúc thư mục

```
src/
├── app/             # routes (App Router)
└── lib/api/         # client và hook sinh từ OpenAPI bằng orval
public/              # tài nguyên tĩnh
docs/adr/            # ADR frontend
```

## Trạng thái

Dự án đang được phát triển; các màn hình ở trên đang được hiện thực dần.
