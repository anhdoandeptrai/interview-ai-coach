# Demo hai cổng Admin và Recruiter

## Môi trường local

Video dùng Worker/D1 local và hai Vite dev server:

- Worker API: `http://127.0.0.1:8787`
- Admin: `http://127.0.0.1:5173`
- Recruiter: `http://127.0.0.1:5174`

Mỗi lần quay tạo một thư mục D1 tách biệt trong `node_modules/.cache`, áp dụng toàn bộ migration local và tạo tài khoản/dữ liệu demo mới. Không có lệnh nào gọi D1 remote. Mật khẩu demo được tạo riêng trong lúc chạy và không được ghi vào source.

## Quay video

Chạy từ thư mục gốc:

```sh
pnpm demo:record
```

Video 16:9 hiển thị đồng thời hai cổng trong các cảnh tương tác, kèm lời dẫn tiếng Việt dạng caption và tệp phụ đề SRT. Video MP4 được ghi tại `outputs/web-demo-20261024/interview-ai-coach-admin-recruiter-demo.mp4`.

## Kịch bản

1. Recruiter đăng ký và thấy tài khoản chờ kích hoạt.
2. Admin mở danh sách Recruiters, kích hoạt tài khoản; Recruiter đăng nhập.
3. Recruiter tạo hồ sơ tổ chức; Admin xác minh, Recruiter nhận cập nhật realtime.
4. Recruiter tạo và đăng tin; Admin đang mở trang kiểm duyệt và nhận tin mới qua realtime.
5. Ứng viên mẫu nộp hồ sơ; Recruiter xem chi tiết và đưa hồ sơ vào danh sách ưu tiên.

Luồng camera/micro của ứng dụng người học không thuộc video hai cổng này.
