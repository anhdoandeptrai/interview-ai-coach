# Ứng dụng người học (Flutter)

Ứng dụng nằm trong `apps/learner`. Bốn mục điều hướng chính là **Trang chủ**, **Luyện tập**, **Việc làm** và **Hồ sơ**. Hộp thư mở từ thanh điều hướng cố định; thông báo mở thành bảng trượt. Mã xử lý trạng thái và kết nối HTTP nằm trong `lib/core`, `lib/data`, `lib/viewmodels`; các màn hình nằm trong `lib/views/learner`.

## Đăng nhập và hồ sơ

- Đăng ký, đăng nhập theo cơ chế máy chủ gửi yêu cầu xác minh rồi kiểm tra câu trả lời, làm mới phiên và đăng xuất. Mã truy cập được lưu trong kho bảo mật của thiết bị.
- Hồ sơ gồm thông tin cá nhân, cài đặt ngôn ngữ/thông báo và quyền riêng tư cho dữ liệu được hiển thị công khai.
- Có các lựa chọn đồng ý riêng cho sử dụng nội dung nghiên cứu (`research.v1`), gửi văn bản tới AI bên ngoài (`external-text-ai.v1`) và dùng tín hiệu khuôn mặt trong điểm (`facial-scoring-consent.v2`). Worker không bật quyền cũ nếu phiên bản không khớp.

## Luồng luyện tập hiện có

1. Từ Trang chủ hoặc Luyện tập, người học chọn **Phỏng vấn** hoặc **Thuyết trình**, ngôn ngữ, số câu hỏi và thời lượng. Phỏng vấn dùng CV; thuyết trình dùng tài liệu PDF hoặc trang trình chiếu.
2. Người học chọn PDF. Ứng dụng giới hạn dung lượng, trích xuất lớp văn bản có sẵn trước; nếu PDF scan không có văn bản chọn được, ứng dụng raster hóa và nhận dạng chữ cục bộ bằng ML Kit (tối đa 100 trang). Sau đó ứng dụng xin địa chỉ tải lên, gửi tệp vào KV qua Worker rồi hoàn tất bằng thông tin tệp, mã kiểm tra và văn bản đã trích xuất. Worker lưu trạng thái `READY`. Tệp ảnh trang OCR chỉ tồn tại tạm trong vùng lưu trữ thiết bị và được xóa sau mỗi trang; không gửi tới dịch vụ OCR bên ngoài.
3. Ứng dụng yêu cầu tạo bộ câu hỏi, theo dõi trạng thái, xuất bản bộ câu hỏi rồi tạo phiên luyện tập. Worker dùng Gemini nếu khóa/mô hình được cấu hình và người học đã đồng ý gửi văn bản; nếu không, Worker tạo câu dựa trên nội dung tài liệu bằng quy tắc cục bộ.
4. Màn hình kiểm tra thiết bị có hình xem trước camera và nút thử micro. Người học đọc thử; ứng dụng hiển thị đoạn nhận dạng ngắn để xác nhận hoạt động. Bản thử này không được gửi tới API Interview; nhận dạng giọng nói có thể tùy thuộc dịch vụ nhận dạng của hệ điều hành/thiết bị.
5. Trong phòng luyện, camera lấy mẫu hình ảnh trên thiết bị; ML Kit ước lượng khuôn mặt/tư thế, còn TFLite phân loại 7 biểu cảm. Nhãn, độ tin cậy và gợi ý hiện trên hình xem trước. Nhận dạng giọng nói tạo bản chép lời; người học có thể sửa rồi lưu từng câu lên API. Phòng luyện gửi bản chép lời và số liệu hướng dẫn tổng hợp, không gửi video/âm thanh gốc tới Worker.
6. Khi kết thúc, ứng dụng lưu câu cuối và bản tổng hợp hướng dẫn rồi hoàn tất phiên. Worker chấm nội dung bằng Gemini khi được cấu hình và có đồng ý; trường hợp khác dùng rubric cục bộ. Điểm có thể kết hợp giọng nói và camera theo trọng số riêng cho phỏng vấn/thuyết trình. Camera chỉ tham gia khi đồng ý đúng phiên bản, và Worker không dùng tín hiệu camera nếu độ tin cậy quá thấp. Nếu chấm lỗi, người học có thể yêu cầu thử lại.
7. Sau khi có kết quả, người học có thể trò chuyện với huấn luyện viên theo phiên; lịch sử được lưu. Gemini tùy chọn theo đồng ý văn bản; khi tắt hoặc lỗi, Worker trả lời cục bộ dựa trên đánh giá và câu trả lời phiên.

## Lưu ý về điểm số trên môi trường thật

Điểm nội dung hiện dùng Gemini tùy chọn hoặc rubric cục bộ. Khi số liệu trình bày có sẵn, Worker dùng trọng số mục tiêu 30% cho phỏng vấn và 40% cho thuyết trình; mỗi tín hiệu giữ phần trọng số thiết kế của nó, nên thiếu camera/giọng nói không làm tăng tỷ trọng tín hiệu còn lại. Điểm là hỗ trợ luyện tập, không phải đánh giá tâm lý hay quyết định tuyển dụng.

Gemini chỉ bật sau khi người vận hành đặt bí mật `GEMINI_API_KEY` và biến `GEMINI_MODEL` cho Worker; hiện chưa có thông tin xác nhận khóa và smoke test production. Xem [kiến trúc](architecture.md), [API và dữ liệu](api-data.md), [bảng tình trạng](feature-status.md) để phân biệt hệ thống Worker với NestJS/BullMQ.

## Việc làm và đơn ứng tuyển

- Duyệt, tìm kiếm/lọc cơ hội, xem chi tiết và nộp đơn; ứng dụng hiển thị danh sách đơn của người học.
- So khớp CV dùng từ khóa có dấu vết bằng chứng và trọng số/ngưỡng được cấu hình ở tin tuyển dụng. Đây là chỉ báo hỗ trợ, không phải quyết định tuyển dụng tự động.
- Bảng xếp hạng và hồ sơ công khai tuân theo cài đặt quyền riêng tư. Nhà tuyển dụng có thể gửi lời mời; ứng dụng hiển thị thông báo.

## Hộp thư và thông báo

- Hộp thư hiển thị danh sách hội thoại và mở từng cuộc trò chuyện ở màn hình riêng; người dùng có thể gửi tin và đánh dấu đã đọc.
- Ứng dụng điện thoại đồng bộ dữ liệu mới bằng cách hỏi API có xác thực theo dấu vị trí lưu gần nhất; thông báo có màn hình riêng.
- Hộp thư giữa nhà tuyển dụng và người học là hội thoại giữa người thật. Trò chuyện với huấn luyện viên AI theo phiên luyện tập là luồng khác.

## API và quyền truy cập

Cấu hình trên môi trường thật dùng Worker tại `/api/v1`. Các nhóm API chính gồm `/auth`, `/me`, `/documents`, `/question-sets`, `/practice/sessions`, `/opportunities`, `/leaderboard`, `/conversations`, `/notifications` và `/realtime/poll`. Chi tiết ở [API và dữ liệu](api-data.md).
