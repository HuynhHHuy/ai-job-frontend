# ADR-014: Sinh client và hook TanStack Query từ `openapi.json` bằng orval

Ngày: 2026-12-08 · Trạng thái: **Đã chốt** (2026-12-07) · Liên quan: [design.md](https://github.com/HuynhHHuy/ai-job-backend/blob/main/docs/design.md) mục 7 · [api-spec.md](https://github.com/HuynhHHuy/ai-job-backend/blob/main/docs/api-spec.md) · [ADR-001](https://github.com/HuynhHHuy/ai-job-backend/blob/main/docs/adr/ADR-001-multi-repo.md) · plan.md S1-02, S2-06

## Bối cảnh

Backend và frontend ở hai repo (ADR-001), nên không chia sẻ type trực tiếp được. Backend là nguồn sự thật của API contract: Swagger sinh từ schema Zod, `openapi.json` sinh trong CI và commit vào repo backend (S1-02). Frontend dùng TanStack Query để gọi API và cần biết ngay khi API đổi.

## Quyết định

- Dùng **orval** sinh type, client và hook TanStack Query từ `openapi.json` của backend, đặt trong `src/lib/api/`. Lệnh: `pnpm gen:api`.
- Không viết tay hàm gọi API hay type cho request, response. Code sinh ra không sửa tay.
- Client gọi thẳng `api.<domain>` với `credentials: 'include'` để cookie refresh được gửi (ADR-010).

## Phương án đã cân nhắc

| Phương án | Lý do không chọn |
|---|---|
| Package `api-client` dùng chung trong monorepo | Đã bỏ monorepo (ADR-001) |

## Hệ quả

- API đổi mà frontend chưa cập nhật thì lỗi ngay lúc build (typecheck).
- Quy ước đặt tên trong `openapi.json` (operationId, tag theo module) quyết định tên hook; cần thống nhất khi làm S1-02.
- Hook query của TanStack có thể prefetch hoặc refetch khi focus, nên mọi thao tác ghi phải là `POST`/`PATCH`/`DELETE`, không đặt trong `GET` (lý do tách `POST /applications/:id/open`, api-spec OQ-12).
- **Đã chốt (S2-06):** `orval.config.ts` đọc mặc định `../ai-job-backend/openapi.json` (ghi đè qua biến `OPENAPI_SPEC`), sinh vào `src/lib/api/generated/` và commit code sinh ra để CI frontend chạy độc lập không cần checkout repo backend.
