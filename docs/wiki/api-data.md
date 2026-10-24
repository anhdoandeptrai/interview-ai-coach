# API, dữ liệu và xử lý nền

## API trên môi trường đang vận hành

Địa chỉ gốc: `https://interview-mobile-edge-api.doanda22.workers.dev/api/v1`. Mã thực thi nằm trong `apps/mobile-edge-api/src/index.ts`, `web-routes.ts`, các mô-đun định nghĩa đường dẫn API dùng chung và `jobs.ts`.

| Nhóm | Một số đường dẫn | Người dùng |
|---|---|---|
| Kiểm tra dịch vụ/danh mục | `GET /health`, `GET /i18n/catalog`, `GET /i18n/locales` | Công khai |
| Đăng nhập/tài khoản | `/auth/*`, `/me`, `/me/settings` | Người học, nhà tuyển dụng hoặc quản trị viên tùy API |
| Tài liệu | `/documents/*` | Chủ sở hữu; mã tải lên có thời hạn |
| Bộ câu hỏi/luyện tập | `/question-sets/*`, `/practice/sessions/*` | Chủ sở hữu; phiên luyện thuộc người học tạo phiên |
| Tin tuyển dụng/đơn ứng tuyển | `/opportunities`, các API đơn ứng tuyển, `match-cv` | Xem công khai; nộp đơn/so khớp cần đăng nhập người học |
| Bảng xếp hạng | `/leaderboard`, `/leaderboard/:id` | Công khai, đã lọc theo quyền riêng tư |
| Nhắn tin giữa người dùng | `/conversations/*` | Thành viên hội thoại, có kiểm tra vai trò nhà tuyển dụng/quản trị viên |
| Thông báo/đồng bộ | `/notifications/*`, `/realtime/poll` | Chủ tài khoản đã đăng nhập |
| Nhà tuyển dụng | `/recruiter/organizations/*`, `/recruiter/opportunities/*`, ứng viên, hội thoại | Tài khoản nhà tuyển dụng |
| Quản trị | `/admin/analytics/*`, người học, bảng xếp hạng, kiểm duyệt, nhật ký, bản dịch, xuất dữ liệu nghiên cứu/hình ảnh | Tài khoản `UNIVERSITY_ADMIN` |

Hầu hết API riêng tư yêu cầu mã truy cập dạng bearer. Đăng nhập dùng quy trình xác minh hai bước, mã truy cập ngắn hạn, thay mới mã làm mới và thu hồi phiên. Chỉ có thể khởi tạo tài khoản quản trị đầu tiên khi cung cấp bí mật tạm thời ở máy chủ; xem `apps/mobile-edge-api/scripts/bootstrap-admin.mjs` và hướng dẫn triển khai. Không ghi thông tin đăng nhập hay giá trị bí mật vào tài liệu.

## Lưu trữ trên môi trường đang vận hành thật

Cơ sở dữ liệu Cloudflare D1, được nối với Worker qua `DB`, lưu dữ liệu ứng dụng. KV, được nối qua `FILES`, lưu các tệp tải lên theo khóa được tạo tự động. Hàng đợi, được nối qua `JOBS`, xử lý công việc nền. Các bản cập nhật cơ sở dữ liệu nằm ở `apps/mobile-edge-api/migrations/`.

Các bảng hiện có gồm: `users`, `user_settings`, `auth_challenges`, `sessions`, `upload_tokens`, `documents`, `question_sets`, `questions`, `practice_sessions`, `session_answers`, `answer_mutations`, `practice_evaluations`, `media_captures`, `cv_assessments`, `opportunities`, `applications`, `conversations`, `messages`, `practice_chat_messages`, `notifications`, `realtime_events`, `organizations`, `organization_members`, `audit_logs`, `translation_catalogs` và `ai_runs` (telemetry không lưu prompt/câu trả lời gửi nhà cung cấp).

Kiểm tra chủ sở hữu và vai trò giới hạn quyền đọc/ghi. Bản ghi tài liệu lưu khóa tệp, mã kiểm tra và trạng thái; phiên luyện liên kết câu trả lời với kết quả chấm; đơn ứng tuyển liên kết tin tuyển dụng với người học. Tin nhắn hộp thư giữa người dùng tách biệt với `practice_chat_messages`. Sự kiện đồng bộ được giới hạn theo người dùng; Worker trả về tối đa 50 sự kiện theo mã vị trí và xóa dữ liệu quá hạn.

## Luồng tải tài liệu và lưu dữ liệu luyện tập

Tải PDF qua nhiều bước: xin địa chỉ/mã tải lên, gửi tệp bằng `PUT` vào KV qua Worker, rồi hoàn tất kèm thông tin tệp, mã kiểm tra và phần văn bản đã trích xuất. Worker kiểm tra quyền sở hữu, mã tải lên, tệp và mã kiểm tra trước khi chuyển trạng thái tài liệu sang sẵn sàng. Flutter ưu tiên trích xuất lớp văn bản trên thiết bị. Khi lớp này trống hoặc gần như trống, Android/iOS raster hóa PDF scan rồi nhận dạng cục bộ bằng ML Kit Latin; OCR giới hạn 100 trang và văn bản trích xuất tổng cộng 200.000 ký tự. Tệp ảnh trang tạm được xóa sau nhận dạng, không gửi ảnh sang Worker/Gemini.

Câu trả lời được ghi/cập nhật theo từng câu hỏi và có trường phiên bản/mã chống xử lý trùng lặp. Ứng dụng gửi riêng bản tổng hợp hướng dẫn rồi hoàn tất phiên; chấm điểm diễn ra bất đồng bộ. Worker lưu kết quả, còn trang kết quả trên điện thoại liên tục hỏi tới khi hoàn tất.

> **Lưu ý khi tích hợp:**

- Khi lưu câu trả lời, Worker ghi phiên bản nhưng chưa từ chối bản cập nhật cũ bằng lỗi xung đột; chưa nên xem trường phiên bản là kiểm soát cập nhật đồng thời hoàn chỉnh.
- Khi thu hồi đồng ý dùng camera, Worker xóa các trường mặt khỏi bản tổng hợp đã lưu, đặt lại kết quả các phiên hoàn tất để chấm lại, rồi gửi việc vào hàng đợi.

## Công việc nền và thuật toán trên môi trường thật

Các loại công việc trong hàng đợi gồm tạo câu hỏi, chấm phiên luyện, so khớp CV và phân tích dữ liệu hình ảnh. Sau lần thử cuối, Worker cập nhật trạng thái bản ghi liên quan sang `FAILED` và ghi telemetry lỗi.

| Khu vực | Hành vi Worker hiện tại | Giới hạn hiện tại |
|---|---|---|
| Tạo câu hỏi | Gemini có thể tạo JSON câu hỏi theo tài liệu sau khi có cấu hình Worker và đồng ý xử lý văn bản; nếu không thì dùng quy tắc trích nội dung/câu hỏi cục bộ | OCR PDF scan chạy cục bộ ở Flutter Android/iOS; Gemini chưa bật mặc định |
| Chấm phiên luyện | Gemini tùy chọn chấm phần nội dung; Worker fallback sang rubric cục bộ. Có thể cộng tín hiệu giọng nói/camera đã có và được phép với trọng số theo loại phiên | Chi phí Gemini hiện chưa tính được nếu thiếu biểu phí cấu hình; chưa có smoke test production |
| Trò chuyện với huấn luyện viên | Lưu lịch sử theo phiên; Gemini tùy chọn nhận ngữ cảnh đã lọc định danh, nếu không có thì trả lời cục bộ theo kết quả/câu trả lời | Trò chuyện có thể ở mức gợi ý quy tắc cục bộ khi Gemini tắt hoặc lỗi |
| So khớp CV | Khớp từ khóa đã chuẩn hóa dấu và cung cấp trích đoạn bằng chứng; dùng trọng số/ngưỡng của tin tuyển dụng | Là so khớp xác định, chưa phải phân tích ngữ nghĩa |
| Telemetry | `ai_runs` lưu tác vụ, provider/model, phiên bản prompt, thành công/lỗi, token, độ trễ, chi phí nếu biết | Không lưu prompt/câu trả lời; giá Gemini chưa được gắn vào cấu hình nên dashboard báo chưa đủ dữ liệu |
| Hàng đợi media | Xuất bản ghi media tải lên và tín hiệu giọng nói/khuôn mặt tổng hợp trong phiên hoàn tất đủ quyền thành NDJSON ẩn danh | Không có bước gán nhãn/huấn luyện trong giao diện; không bao gồm transcript, video hoặc âm thanh realtime |

Gemini tùy chọn cho tạo câu hỏi, chấm nội dung và chat được gọi trực tiếp từ Worker qua `generateContent`. Worker chỉ gửi văn bản khi có `GEMINI_API_KEY`, `GEMINI_MODEL` và đồng ý hiện hành; nếu thiếu hoặc provider lỗi, luồng dùng xử lý cục bộ. Worker không gửi ảnh, âm thanh, video hay phân phối biểu cảm lên Gemini. Phân tích tệp media gốc vẫn là luồng riêng và không thay thế số liệu tổng hợp trên thiết bị.

## Hệ thống máy chủ chạy riêng trên máy cá nhân

Các đường dẫn API NestJS trong `apps/api`, lược đồ Prisma/PostgreSQL và tiến trình BullMQ trong `apps/worker` tạo thành hệ thống máy chủ thứ hai, độc lập với Worker đang vận hành thật. Lệnh `pnpm infra:up` ở thư mục gốc khởi động PostgreSQL, Redis, MinIO và Mailpit. Hệ thống này có nơi lưu trữ, hàng đợi và trạng thái riêng; D1 và PostgreSQL không tự đồng bộ. Xem [kiến trúc](architecture.md) và [vận hành](operations.md) trước khi chọn địa chỉ API.
