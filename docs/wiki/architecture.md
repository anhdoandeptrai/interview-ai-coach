# Kiến trúc hệ thống

## Sơ đồ thành phần

```mermaid
flowchart LR
  M[Ứng dụng người học Flutter] -->|HTTPS /api/v1| W[Cloudflare Worker<br/>Hono]
  A[Cổng quản trị<br/>React + Vite] -->|HTTPS /api/v1/admin| W
  R[Cổng nhà tuyển dụng<br/>React + Vite] -->|HTTPS /api/v1/recruiter| W
  W --> D[(Cloudflare D1)]
  W --> K[(Cloudflare KV<br/>FILES)]
  W --> Q[Hàng đợi Cloudflare Queue<br/>JOBS]
  Q --> W
  M -. tùy chọn trên máy cá nhân/gỡ lỗi .-> N[API NestJS]
  N --> P[(PostgreSQL / Prisma)]
  N --> B[Worker BullMQ]
  B --> X[(Redis + MinIO)]
```

## Nhánh đang vận hành thật

Môi trường đang vận hành thật có ba ứng dụng dùng chung một API và cơ sở dữ liệu:

| Thành phần | Vị trí mã nguồn | Địa chỉ đang vận hành / vai trò |
|---|---|---|
| Ứng dụng người học | `apps/learner` (Flutter) | API Worker được khai báo trong `apps/learner/tool/env/production.example.json` |
| Cổng quản trị | `apps/admin-web` (React/Vite) | `https://admin-interview-ai-coach.vercel.app`, dùng các API Worker `/admin/*` |
| Cổng nhà tuyển dụng | `apps/recruiter-web` (React/Vite) | `https://recruiter-interview-ai-coach.vercel.app`, dùng các API Worker `/recruiter/*` |
| API dùng chung | `apps/mobile-edge-api` (Hono trên Cloudflare Workers) | `https://interview-mobile-edge-api.doanda22.workers.dev/api/v1` |
| Cơ sở dữ liệu và nơi lưu tệp/công việc | D1, KV `FILES`, Queue `JOBS` | Các kết nối cấu hình Worker trong `apps/mobile-edge-api/wrangler.jsonc` |

Hai ứng dụng Vercel trỏ tới Worker. Cấu hình ứng dụng di động trên môi trường thật cũng dùng cùng API này. Worker thực thi xác thực và phân quyền ở phía máy chủ: API riêng tư yêu cầu mã bearer hợp lệ, còn các đường dẫn giới hạn vai trò sẽ kiểm tra quyền tài khoản.

## Hệ thống máy chủ trên máy cá nhân/chạy song song

Kho mã còn có một hệ thống máy chủ NestJS riêng:

- `apps/api`: REST API dùng NestJS, Prisma và PostgreSQL.
- `apps/worker`: tiến trình xử lý hàng đợi BullMQ, dùng Redis và MinIO.
- `infra/` và `scripts/local-stack.mjs` ở thư mục gốc: Docker Compose, bản cập nhật cơ sở dữ liệu, dữ liệu mẫu và lệnh quản lý môi trường trên máy cá nhân.
- `packages/ai-provider`, `services/ai-model` và `scripts/ai`: kết nối nhà cung cấp mô hình, dịch vụ mô hình và mã nghiên cứu/huấn luyện.

Nhánh này có các điểm mở rộng nhà cung cấp AI và phần lưu điểm/số liệu `AiRun` phong phú hơn, được mô tả trong các ghi chú cũ. Tuy vậy, nó không đứng sau địa chỉ Worker đang vận hành thật. Không kết luận một tính năng trong `apps/api` hoặc `apps/worker` đang chạy trên môi trường thật cho tới khi được tích hợp vào `apps/mobile-edge-api`.

Trên máy cá nhân, ứng dụng Admin và Recruiter mặc định gọi Worker ở cổng `8787`, còn Flutter mặc định gọi Worker đang vận hành. Muốn Flutter gọi NestJS ở cổng `3000`, cần truyền `API_BASE_URL` rõ ràng. Chỉ chạy `pnpm infra:up` không làm cả ba ứng dụng chuyển sang dùng chung backend local.

## Nền tảng giao diện web và ứng dụng di động

- Hai ứng dụng quản trị và nhà tuyển dụng được triển khai riêng bằng Vite nhưng dùng chung thành phần giao diện và chủ đề từ `packages/design-system`.
- Ứng dụng Flutter dùng `packages/mobile_ui` cùng màn hình/điều hướng riêng trong `apps/learner/lib/views/learner`.
- Hợp đồng API và OpenAPI nằm trong `packages/contracts`; mã thực thi các đường dẫn API của Worker đang vận hành nằm trong `apps/mobile-edge-api/src`.
- Tài liệu thiết kế gốc ở `design-system/interview-ai-coach/MASTER.md`; màu sắc và các giá trị giao diện dùng chung nằm trong `packages/design-system/tokens.json`.

## Xử lý nền

Các công việc trên môi trường đang vận hành được gửi qua Cloudflare Queue và xử lý bởi Worker. Loại công việc hiện có gồm tạo câu hỏi, chấm phiên luyện tập, so khớp CV và phân tích dữ liệu hình ảnh. NestJS/BullMQ trên máy cá nhân dùng hàng đợi, tiến trình xử lý và nơi lưu trữ riêng. Hai hệ thống hàng đợi không dùng chung cơ sở dữ liệu và không tự đồng bộ kết quả công việc.

## Đồng bộ gần thời gian thực

Các ứng dụng đang vận hành thật hiện lấy sự kiện mới bằng cách gọi có xác thực tới `/api/v1/realtime/poll` kèm dấu vị trí đồng bộ (cursor). Sự kiện được giới hạn theo người dùng và chỉ lưu trong một khoảng thời gian. README cũ mô tả luồng SSE `/realtime/stream` dùng Redis; đó là mô tả hệ thống NestJS trước đây, không phải đường dẫn API của Worker hiện tại.

## Nơi cần xem khi thay đổi hệ thống

Muốn xác nhận hành vi trên môi trường đang vận hành, hãy kiểm tra mã ứng dụng cùng `apps/mobile-edge-api/src` và các bản cập nhật cơ sở dữ liệu của Worker. Muốn kiểm tra hệ thống máy chủ trên máy cá nhân, xem `apps/api`, `apps/worker`, lược đồ Prisma và `infra/`. Cần giữ đồng bộ hành vi API, quyền, vòng đời lưu trữ và phiên bản cho phép xử lý dữ liệu trên đúng hệ thống sẽ thay đổi.
