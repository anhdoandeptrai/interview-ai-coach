# Wiki hệ thống Interview AI Coach

**Phạm vi:** hiện trạng mã nguồn và môi trường triển khai được rà soát ngày 17/10/2026. Wiki mô tả hệ thống đang có, phân biệt hệ thống máy chủ vận hành thật với hệ thống máy chủ chạy song song, rồi chốt danh sách phần cần hoàn thiện. Đây không phải đề xuất tính năng mới.

## Các trang trong wiki

- [Kiến trúc và các ứng dụng](architecture.md): cấu trúc thư mục, kết nối giữa các thành phần và sự khác nhau giữa hai hệ thống máy chủ.
- [Ứng dụng người học](learner-mobile.md): các màn hình, hồ sơ, luyện tập, cơ hội việc làm và nhắn tin.
- [Cổng nhà tuyển dụng](recruiter-web.md): tổ chức, tin tuyển dụng, hồ sơ ứng viên và hộp thư.
- [Cổng quản trị](admin-web.md): tổng quan, xác minh, kiểm duyệt, báo cáo và quản trị AI/dữ liệu.
- [API và dữ liệu](api-data.md): các nhóm API, quyền truy cập, D1, hàng đợi và cách xử lý hiện tại.
- [Vận hành và phát hành](operations.md): cấu hình trên máy cá nhân, biên dịch, triển khai và kiểm tra trước khi phát hành.
- [Danh mục toàn bộ tính năng hiện có](feature-status.md): các chức năng theo từng ứng dụng và mức độ hoàn thiện hiện tại.

## Nguồn thông tin

Wiki được tổng hợp từ mã trong `apps/`, `packages/`, cấu hình triển khai, các bản cập nhật cơ sở dữ liệu và luồng giao diện hiện tại. Tài liệu `docs/BAO_CAO_*`, kế hoạch giao diện và báo cáo kiểm tra chất lượng là ảnh chụp tại thời điểm trước; dùng để tham khảo lịch sử, không thay thế trạng thái trong wiki. Vẫn cần đọc `docs/DEPLOYMENT.md` và `docs/PRACTICE_FLOW.md` cùng phần giải thích về hệ thống máy chủ vận hành thật/song song trong wiki.

## Tóm tắt hiện trạng

- Ứng dụng Flutter cho người học, cổng React/Vite cho quản trị viên và nhà tuyển dụng cùng dùng Cloudflare Worker + D1 trong môi trường đang vận hành thật.
- Kho mã còn hệ thống máy chủ NestJS + Prisma + PostgreSQL, worker BullMQ/Redis và MinIO. Nhánh này dùng trên máy cá nhân hoặc triển khai riêng; các cổng web đang vận hành thật không gọi tới đây.
- Các luồng chính đã nối giữa giao diện, Worker, D1 và Queue: đồng ý dữ liệu có phiên bản, tạo câu/chấm/chat có Gemini tùy chọn và fallback cục bộ, chấm nội dung cùng tín hiệu trình bày đủ điều kiện, cấu hình so khớp CV, nhắn tin từ hồ sơ ứng viên và telemetry quản trị.
- Các phần trong mã đã khép kín gồm OCR cục bộ cho PDF scan, bản dịch/catalog locale nhập thêm trên web và xuất tín hiệu luyện tập tổng hợp đủ consent trong hàng đợi media. Còn áp dụng migration/cấu hình production, secrets/mô hình Gemini nếu muốn bật, cùng nghiệm thu trên production và thiết bị thật.
- Không mở rộng phạm vi tính năng. Danh sách hoàn thiện chỉ bao gồm sửa hoặc nối các hành vi đã xuất hiện trong giao diện, hợp đồng API, tài liệu sản phẩm và mã hiện có.

## Cách hiểu các trạng thái

- **Đã có trong mã:** giao diện/API/đường dữ liệu đã được cài đặt; chưa có nghĩa là đã nghiệm thu ở mọi môi trường.
- **Fallback cục bộ:** luồng chạy không cần khóa nhà cung cấp; Worker dùng thuật toán xác định để sinh câu, chấm điểm hoặc trả lời coaching tùy tác vụ.
- **Thiếu kết nối:** các phần riêng lẻ đã có nhưng dữ liệu chưa đi/được đọc đúng xuyên suốt luồng.
- **Chưa nghiệm thu:** cần chạy bằng tài khoản trên môi trường thật và thiết bị thật để xác nhận; không đồng nghĩa phải thêm tính năng mới.

## Giải nghĩa thuật ngữ

- **API:** giao diện để các ứng dụng gửi yêu cầu và nhận dữ liệu từ máy chủ.
- **Worker:** chương trình máy chủ nhận yêu cầu API và xử lý công việc nền.
- **D1:** cơ sở dữ liệu SQL của Cloudflare; **KV:** kho lưu trữ dữ liệu theo khóa; **Queue:** hàng đợi công việc của Cloudflare.
- **Môi trường vận hành thật:** phiên bản ứng dụng và máy chủ đang được người dùng truy cập.
- **Quyền đồng ý xử lý dữ liệu:** lựa chọn cho phép dùng dữ liệu theo một mục đích cụ thể; mỗi mục đích có thể có phiên bản riêng.
- **Bộ tiêu chí chấm:** các tiêu chí và trọng số dùng để tính điểm (trong mã có thể gọi là rubric).
- **Dấu vị trí đồng bộ:** giá trị cho biết ứng dụng đã nhận tới sự kiện nào, để lần hỏi tiếp theo chỉ lấy phần mới.
