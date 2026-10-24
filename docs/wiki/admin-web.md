# Cổng quản trị

Ứng dụng nằm trong `apps/admin-web`, xây dựng bằng React/Vite và dùng chung thư viện giao diện trong `packages/design-system`. Trang đang vận hành thật: `https://admin-interview-ai-coach.vercel.app`. Địa chỉ API được cấu hình bằng `VITE_ADMIN_API_URL`; các API quản trị nằm dưới `/api/v1/admin/*` và yêu cầu tài khoản có quyền `UNIVERSITY_ADMIN`.

## Đăng nhập

Quản trị viên đăng nhập theo cơ chế máy chủ gửi yêu cầu xác minh rồi kiểm tra câu trả lời, dùng mã truy cập, làm mới phiên và đăng xuất. Môi trường đang vận hành thật chưa có tài khoản quản trị tạo sẵn; tài khoản đầu tiên được khởi tạo theo [hướng dẫn triển khai](../DEPLOYMENT.md). Không ghi thông tin đăng nhập thật vào wiki.

## Các khu vực hiện có

- **Tổng quan:** xem số liệu hoạt động chung.
- **Người học:** tìm kiếm, xem hồ sơ chi tiết và xuất CSV.
- **Bảng xếp hạng:** xem thứ hạng công khai.
- **Xác minh tổ chức:** duyệt trạng thái `PENDING`, `VERIFIED` hoặc `SUSPENDED`. Tổ chức phải được xác minh mới có thể đăng tin.
- **Kiểm duyệt:** xem, đăng hoặc đóng tin tuyển dụng theo quyền quản trị.
- **Báo cáo và nhật ký kiểm toán:** lọc khoảng thời gian, xem hoạt động và xuất dữ liệu hoạt động, người học, sự kiện kiểm toán dưới dạng CSV.
- **AI và bộ dữ liệu:** xem lượt chạy/lỗi/độ trễ AI, chi phí đã biết, xuất danh sách dữ liệu nghiên cứu và hàng đợi media.
- **Cài đặt:** hồ sơ quản trị viên, thông báo, ngôn ngữ và nhập danh mục bản dịch.

## Dữ liệu và giới hạn hiện tại

- Các KPI telemetry đọc từ `ai_runs` trong D1. Chi phí hiển thị là “Chưa đủ dữ liệu giá” khi có lượt Gemini chưa biết biểu phí; lượt cục bộ có chi phí 0.
- `confidence` của hồ sơ người học hiện không có phép đo hiệu chuẩn và API trả `null` thay vì giá trị giả.
- Cổng quản trị hiển thị telemetry và trạng thái dữ liệu; hiện chưa có quy trình huấn luyện/phát hành mô hình trong Worker production.
- Hàng đợi media xuất NDJSON kết hợp bản ghi media tải lên với tín hiệu tổng hợp từ phiên hoàn tất có quyền nghiên cứu `research.v1` hiện hành. Trường khuôn mặt chỉ xuất khi cả consent camera hiện hành và phiên bản consent trong summary khớp `facial-scoring-consent.v2`; mỗi mẫu chỉ chứa nhóm số liệu được cho phép và mã mẫu băm, không có learner/session ID, transcript hay tệp ghi realtime.
- Dữ liệu nghiên cứu/media trả về NDJSON và giao diện lưu tệp với đuôi `.ndjson`.
- Hai cổng web dùng catalog Việt/Anh có sẵn, nhập catalog `.xlsx`, `.xls`, `.csv` hoặc `.json` cho nhiều locale, cho phép chọn locale đã nhập và dùng tiếng Anh cho key còn thiếu. API công khai danh sách locale đang hoạt động để bộ chọn được cập nhật sau khi import.

## Phân quyền và dữ liệu

API quản trị gồm số liệu tổng quan, danh sách/xuất dữ liệu người học, bảng xếp hạng, kiểm duyệt tổ chức và tin tuyển dụng, nhật ký kiểm toán, danh mục bản dịch, dữ liệu nghiên cứu và dữ liệu hình ảnh dạng NDJSON. Chỉ quản trị viên được phép gọi các API này. Dữ liệu cá nhân và tệp hình ảnh/video gốc không được đưa vào bản xuất công khai. Xem [API và dữ liệu](api-data.md) để biết chi tiết đường dẫn và cấu trúc lưu trữ.

## Phần cần hoàn thiện trong phạm vi đã chốt

Hàng đợi media nhận dữ liệu tổng hợp có quyền hợp lệ từ phiên hoàn tất và media tải lên; đây là danh sách mẫu cần xem xét, không phải quy trình gán nhãn hay huấn luyện mô hình. Bản dịch hai cổng đã dùng catalog mặc định và locale nhập thêm. Các việc production còn lại được liệt kê trong [bảng tình trạng](feature-status.md).
