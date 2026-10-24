# Vận hành và phát hành

## Chạy ứng dụng giao diện với API hiện tại

Để phát triển giao diện nhưng vẫn dùng API chung:

```bash
pnpm install
pnpm dev:admin
pnpm dev:recruiter
```

Khi chạy ở chế độ phát triển, hai ứng dụng Vite mặc định gọi Worker trên máy cá nhân tại `http://localhost:8787/api/v1`. Có thể đặt `VITE_ADMIN_API_URL` hoặc `VITE_RECRUITER_API_URL` trỏ tới Worker trên môi trường đang vận hành nếu cần; khi đó phải đăng nhập bằng tài khoản hợp lệ có đúng quyền.

Cấu hình Flutter mặc định gọi Cloudflare Worker đang vận hành ở mọi chế độ, gồm cả debug. Các tệp `apps/learner/tool/env/ios-simulator.json`, `android-device.json` và `production.example.json` đều trỏ tới Worker. Khi cần chạy với NestJS trên máy cá nhân, truyền `--dart-define=API_BASE_URL=...`; dùng `127.0.0.1:3000` cho iOS simulator, `10.0.2.2:3000` cho Android emulator hoặc IP LAN của máy chủ cho thiết bị thật. Không đưa khóa bí mật vào bản dựng Flutter/web.

## Chạy Cloudflare Worker trên máy cá nhân

Chạy từ thư mục gốc của kho mã:

```bash
pnpm --filter @interview/mobile-edge-api db:local:migrate
pnpm --filter @interview/mobile-edge-api dev
```

Wrangler mặc định chạy Worker trên máy cá nhân ở cổng `8787`, dùng D1/KV/Queue riêng. Các kết nối cấu hình này tách biệt với dữ liệu đang vận hành thật. Tạo tài khoản/dữ liệu thử nghiệm trong môi trường trên máy cá nhân; không chạy lệnh tạo dữ liệu mẫu lên môi trường thật.

## Chạy riêng hệ thống NestJS/BullMQ

```bash
pnpm install
pnpm infra:up
pnpm infra:status
```

Nhóm lệnh này khởi động PostgreSQL, Redis, MinIO, Mailpit, API NestJS và tiến trình BullMQ. API mặc định ở `http://localhost:3000/api/v1`; tài liệu Swagger ở `/docs`. `pnpm infra:down` dừng các dịch vụ; `pnpm infra:reset -- --yes` xóa dữ liệu trong các ổ đĩa của môi trường trên máy cá nhân, chỉ chạy khi muốn xóa dữ liệu thử nghiệm. Hệ thống này tách biệt với D1/Worker và không đồng bộ dữ liệu với môi trường đang vận hành thật.

Khi cần kiểm tra Flutter với NestJS trên máy cá nhân, đặt địa chỉ API của trình giả lập iOS là `http://127.0.0.1:3000/api/v1`, Android là `http://10.0.2.2:3000/api/v1`, hoặc dùng địa chỉ mạng nội bộ của máy chủ cho thiết bị thật.

## Triển khai lên môi trường đang vận hành thật

Môi trường đang vận hành thật có hai dự án Vercel và một Worker/D1 dùng chung. Trình tự cập nhật cơ sở dữ liệu/triển khai, cấu hình Vercel và khởi tạo tài khoản quản trị đầu tiên được ghi trong [hướng dẫn triển khai](../DEPLOYMENT.md). Tóm tắt:

1. Kiểm tra cấu hình Worker và áp dụng các bản cập nhật cơ sở dữ liệu trên môi trường thật còn thiếu.
2. Triển khai `apps/mobile-edge-api`.
3. Biên dịch/triển khai hai ứng dụng Vercel với `VITE_ADMIN_API_URL` hoặc `VITE_RECRUITER_API_URL` trỏ tới Worker.
4. Bản phát hành Flutter lấy địa chỉ API từ `API_BASE_URL` trong tệp cấu hình phát hành.

Không chạy `db:remote:seed` hoặc lệnh tạo dữ liệu mẫu lên dữ liệu đang vận hành thật. Chỉ đặt khóa bí mật trong phần cấu hình bí mật ở Cloudflare/Vercel; biến Vite và Flutter được đóng gói vào ứng dụng nên không dùng để chứa bí mật.

## Kiểm tra trước khi phát hành

Các lệnh kiểm tra hiện có gồm `pnpm typecheck`, `pnpm build`, `pnpm test` ở thư mục gốc; mỗi gói còn có lệnh riêng. Lưu ý tập lệnh `test` của cổng quản trị/nhà tuyển dụng hiện chỉ kiểm tra TypeScript, còn Worker `apps/mobile-edge-api` chưa có tập lệnh kiểm thử riêng. Kiểm thử NestJS/BullMQ không tự chứng minh các đường dẫn API Worker đang vận hành thật hoạt động đúng.

Trước khi phát hành, cần xác nhận hai tên miền trả trang, API kiểm tra tình trạng Worker trả `200`, API riêng tư khi chưa đăng nhập trả `401`, quyền người học/nhà tuyển dụng/quản trị viên đúng vai trò và đăng nhập được bằng tài khoản thật. Với luồng luyện tập, cần chạy trên thiết bị thật để kiểm tra quyền camera/micro, nhận dạng giọng nói, điều kiện ánh sáng và trạng thái chấm điểm. Đây là nghiệm thu luồng đã có; danh sách cụ thể nằm ở [tình trạng tính năng](feature-status.md).
