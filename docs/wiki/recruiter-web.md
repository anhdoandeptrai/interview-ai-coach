# Cổng nhà tuyển dụng

Ứng dụng nằm trong `apps/recruiter-web`, xây dựng bằng React/Vite và dùng chung thư viện giao diện trong `packages/design-system`. Trang đang vận hành thật: `https://recruiter-interview-ai-coach.vercel.app`. Ứng dụng gọi Worker chung qua `VITE_RECRUITER_API_URL`; các API được bảo vệ dưới `/api/v1/recruiter/*`.

## Đăng nhập và tổ chức

- Nhà tuyển dụng có thể đăng ký, đăng nhập theo cơ chế máy chủ gửi yêu cầu xác minh rồi kiểm tra câu trả lời, làm mới phiên và đăng xuất.
- Nhà tuyển dụng có thể tạo/cập nhật tổ chức và xem trạng thái xác minh.
- Chỉ tổ chức có trạng thái `VERIFIED` mới được đăng tin. API thực thi điều kiện này.

## Điều hướng và luồng chính

Thanh điều hướng hiện có các mục **Tổng quan**, **Tin tuyển dụng**, **Ứng viên**, **Hộp thư** và **Cài đặt**.

- **Tổng quan:** xem hoạt động và số liệu của nhà tuyển dụng/tổ chức.
- **Tin tuyển dụng:** tạo, sửa, tìm kiếm, đăng hoặc đóng tin; xem ứng viên theo từng tin.
- **Ứng viên:** hiện là danh sách những người đã ứng tuyển vào tin đang chọn, chưa phải trang tìm kiếm toàn bộ ứng viên công khai. Bảng chi tiết ứng viên hiển thị thông tin CV/kết quả so khớp, điểm luyện tập tổng hợp, trạng thái ứng tuyển và các thao tác mời phỏng vấn, chọn vào danh sách ngắn, từ chối hoặc nhắn tin.
- **Hộp thư:** tải hội thoại, gửi tin nhắn và cập nhật trạng thái đã đọc. Worker hỏi dữ liệu mới theo dấu vị trí lưu gần nhất để đồng bộ.
- **Cài đặt:** hồ sơ nhà tuyển dụng, tổ chức, thông báo và ngôn ngữ. Locale đã được quản trị viên nhập vào catalog hoạt động cũng xuất hiện trong bộ chọn; key chưa dịch dùng tiếng Anh làm dự phòng.

## So khớp CV và hồ sơ ứng viên

Worker đánh giá CV bằng từ khóa đã chuẩn hóa dấu, trích đoạn làm bằng chứng và trọng số/ngưỡng đã cấu hình ở tin tuyển dụng. Nếu tin không có tiêu chí trong một nhóm, Worker phân bổ lại trọng số của nhóm trống cho các nhóm còn lại. Đây là cách so khớp cục bộ có thể giải thích, không phải so khớp ngữ nghĩa.

Nút nhắn tin dùng hội thoại gắn với đơn ứng tuyển và mở đúng hội thoại trong Hộp thư. Khi đã có hội thoại, luồng này sử dụng lại thay vì tạo thêm hội thoại trùng.

## Phần cần hoàn thiện

- Luồng ứng viên hiện chỉ hiển thị người đã nộp đơn; chưa có tìm kiếm toàn bộ hồ sơ công khai.
- Điểm luyện tập là điểm tổng hợp theo phiên. Nhà tuyển dụng không xem phân phối biểu cảm hoặc dữ liệu khuôn mặt chi tiết.
- Gemini không tham gia xếp hạng CV; quy tắc Worker dùng trọng số đã cấu hình và ngưỡng tin tuyển dụng.

API nhà tuyển dụng gồm tổ chức, tin tuyển dụng, ứng viên/trạng thái/lời mời, hội thoại/tin nhắn/đánh dấu đã đọc. Xem [API và dữ liệu](api-data.md) cùng [vận hành và phát hành](operations.md).
