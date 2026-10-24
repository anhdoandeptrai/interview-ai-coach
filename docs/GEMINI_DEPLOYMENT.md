# Gemini trên Cloudflare Worker

Ứng dụng người học, cổng nhà tuyển dụng và cổng quản trị trên production cùng dùng Worker tại `apps/mobile-edge-api`. Tài liệu này mô tả tích hợp Gemini trên Worker; cấu hình cho NestJS/BullMQ là một hệ thống riêng và không tự bật Gemini trên production.

## Phạm vi xử lý

Worker gọi Gemini `generateContent` với đầu ra JSON có schema cho ba tác vụ:

- Tạo câu hỏi theo tài liệu luyện tập.
- Đánh giá phần nội dung câu trả lời. Worker tự kết hợp điểm nội dung với tín hiệu giọng nói/camera cục bộ khi đủ điều kiện.
- Trò chuyện huấn luyện theo ngữ cảnh phiên sau khi người học hoàn tất.

So khớp CV vẫn dùng thuật toán từ khóa cục bộ, có trích đoạn bằng chứng, trọng số và ngưỡng lấy từ tin tuyển dụng. Đây không phải chức năng Gemini.

Gemini tắt mặc định. Worker chỉ gọi dịch vụ khi đã đặt cả `GEMINI_API_KEY`, `GEMINI_MODEL` và người học có đồng ý xử lý văn bản với phiên bản `external-text-ai.v1`. Khi thiếu cấu hình, thiếu đồng ý hoặc Gemini lỗi, Worker quay lại xử lý cục bộ. Mã gọi API nằm ở `apps/mobile-edge-api/src/ai.ts`.

## Quyền đồng ý và dữ liệu

- Đồng ý gửi văn bản tới AI bên ngoài (`external-text-ai.v1`) áp dụng riêng cho văn bản tối thiểu cần thiết của tính năng. Trước khi gửi, Worker che email, số điện thoại, URL và tên hiển thị của người học. Worker không lưu prompt hay câu trả lời trả về Gemini trong bảng telemetry.
- Đồng ý dùng tín hiệu khuôn mặt trong điểm (`facial-scoring-consent.v2`) áp dụng cho số liệu tổng hợp được tính trên thiết bị, gồm hướng nhìn, độ ổn định hướng đầu và mức đa dạng biểu cảm quan sát được. Khi thu hồi, Worker xóa số liệu khuôn mặt khỏi bản tổng hợp đã lưu và xếp các phiên đã hoàn tất vào hàng đợi chấm lại.
- Tín hiệu khuôn mặt và giọng nói không được gửi tới Gemini. Worker không gửi ảnh, crop, embedding khuôn mặt, video hoặc âm thanh gốc.
- Điểm mục tiêu dành cho tín hiệu trình bày là 30% với phỏng vấn và 40% với thuyết trình. Từng tín hiệu giữ tỷ trọng thiết kế; phần thiếu không được dồn cho tín hiệu còn lại. Worker bỏ qua số liệu camera có độ tin cậy thấp và bỏ qua tốc độ nói tiếng Việt vì chưa hiệu chuẩn cách đếm từ.
- Trò chuyện được lưu trong `practice_chat_messages` theo phiên. Gemini chỉ nhận ngữ cảnh văn bản gần đây sau khi lọc định danh; nếu không được phép hoặc lỗi, phản hồi cục bộ vẫn hoạt động.

## Cấu hình Worker

1. Áp dụng migration D1 chứa bảng `ai_runs` trước khi phát hành Worker:

   ```sh
   pnpm --filter @interview/mobile-edge-api db:remote:migrate
   ```

2. Trong Cloudflare Worker Settings → Variables and Secrets, đặt `GEMINI_MODEL` làm biến và `GEMINI_API_KEY` làm secret. Không đưa khóa vào Flutter, mã nguồn, `.env` được commit, log hoặc tài liệu. Có thể đặt secret bằng `wrangler secret put GEMINI_API_KEY` từ đúng thư mục Worker.
3. Chọn mã model còn được Google hỗ trợ cho endpoint `generateContent`. Không mã hóa tên model vào ứng dụng; Worker đọc từ `GEMINI_MODEL`.
4. Xác nhận biến/secret có ở môi trường đích rồi chạy smoke test server-side với một tài khoản có đồng ý và một tài khoản không đồng ý. Trường hợp không đồng ý phải dùng fallback cục bộ.
5. Kiểm tra `ai_runs` và trang Quản trị → AI: số lượt, lỗi, token và độ trễ phải phản ánh các lần gọi. Chi phí Gemini hiển thị chưa đủ dữ liệu cho tới khi biểu phí tương ứng được cấu hình; Worker hiện lưu chi phí Gemini là `null`.

Worker dùng endpoint REST `generateContent`, `x-goog-api-key`, `responseMimeType: application/json`, `responseSchema` và giới hạn thời gian 12 giây. Xem [tài liệu Gemini generateContent](https://ai.google.dev/api/generate-content) và [đầu ra có cấu trúc](https://ai.google.dev/gemini-api/docs/structured-output) để kiểm tra giao thức hiện hành.

Tính đến 2026-10-17, migration `0004_ai_telemetry.sql` đã được áp dụng và Worker đã phát hành lên production. Gemini chưa được bật vì secret `GEMINI_API_KEY` chưa được cấu hình; các luồng tiếp tục dùng fallback cục bộ. Chỉ bật Gemini sau khi đặt khóa/mô hình của dự án Google đích và hoàn tất smoke test với tài khoản có đồng ý lẫn không đồng ý.
