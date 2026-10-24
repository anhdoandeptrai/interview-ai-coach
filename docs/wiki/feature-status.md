# Danh mục toàn bộ tính năng hiện có

Danh mục này ghi lại phạm vi sản phẩm đang có trong mã và giao diện. Không đề xuất thêm tính năng. “Đã có” nghĩa là đã có đường đi trong giao diện/API; “Bản cơ bản” nghĩa là chức năng đang dùng quy tắc cố định hoặc phản hồi mẫu; “Chưa nối hết” nghĩa là giao diện thu thập/hiển thị dữ liệu nhưng luồng xử lý chưa dùng dữ liệu đó đầy đủ.

## Ứng dụng người học

| Nhóm | Tính năng hiện có | Trạng thái hiện tại |
|---|---|---|
| Tài khoản | Đăng ký, đăng nhập, làm mới phiên, đăng xuất và lưu mã truy cập an toàn trên thiết bị | Đã có |
| Hồ sơ và quyền riêng tư | Quản lý thông tin hồ sơ, ngôn ngữ, thông báo và quyền hiển thị dữ liệu công khai | Đã có |
| Quyền xử lý dữ liệu | Cho phép riêng việc dùng dữ liệu nghiên cứu, gửi văn bản tới AI bên ngoài và dùng tín hiệu khuôn mặt | Đã khớp phiên bản giữa Flutter và Worker; Worker chỉ nhận quyền hiện hành mới xử lý |
| Trang chủ và điều hướng | Trang chủ, Luyện tập, Việc làm, Hồ sơ; Hộp thư ở thanh điều hướng cố định | Đã có |
| Bảng xếp hạng | Xem thứ hạng và hồ sơ công khai theo cài đặt riêng tư | Đã có |
| Tài liệu | Tải PDF CV hoặc tài liệu thuyết trình; ứng dụng trích văn bản và gửi tệp lên dịch vụ lưu trữ | Đã có; ưu tiên lớp văn bản có sẵn, PDF scan được OCR cục bộ trên Android/iOS (tối đa 100 trang), không tải ảnh trang lên dịch vụ OCR |
| Cấu hình luyện tập | Chọn phỏng vấn/thuyết trình, ngôn ngữ, số câu hỏi, thời lượng và tài liệu tương ứng | Đã có |
| Tạo câu hỏi | Tạo, xem trạng thái và xuất bản bộ câu hỏi theo tài liệu | Worker dùng Gemini khi có cấu hình và đồng ý AI văn bản; nếu không, tạo câu dựa trên nội dung tài liệu và quy tắc cục bộ |
| Kiểm tra thiết bị | Xem trước camera và thử nhận dạng giọng nói trước khi vào phòng luyện | Đã có; người học có thể tiếp tục ở chế độ chỉ nhập văn bản nếu micro/nhận dạng không sẵn sàng |
| Phân tích camera | Phân tích cục bộ khuôn mặt, tư thế và 7 nhóm biểu cảm; hiển thị nhãn, độ tin cậy và gợi ý | Đã có trên thiết bị |
| Trả lời bằng giọng nói | Nhận dạng lời nói thành văn bản, cho phép sửa bản chép lời và lưu câu trả lời theo câu hỏi | Đã có |
| Lưu tiến độ | Tự lưu câu trả lời và gửi số liệu hướng dẫn tổng hợp khi kết thúc | Đã có; không tải video/âm thanh gốc |
| Chấm điểm | Hoàn tất phiên, chờ kết quả chấm, xem điểm/nhận xét và yêu cầu chấm lại khi lỗi | Worker có thang điểm nội dung cục bộ; có thể dùng Gemini cho phần nội dung khi bật cấu hình và có đồng ý |
| Tính điểm đa tín hiệu | Tính nội dung cùng tín hiệu giọng nói và camera tổng hợp | Đã nối; chỉ dùng tín hiệu khuôn mặt khi có đồng ý đúng phiên bản; trọng số mục tiêu khác nhau cho phỏng vấn/thuyết trình; thiếu tín hiệu thì phần trọng số đó không được tự dồn cho tín hiệu khác |
| Trò chuyện sau luyện | Lưu lịch sử trò chuyện với huấn luyện viên AI theo phiên | Đã có ngữ cảnh phiên và câu trả lời; Gemini tùy chọn theo đồng ý, nếu không dùng phản hồi cục bộ theo kết quả |
| Việc làm | Duyệt, tìm kiếm/lọc, xem tin tuyển dụng và danh sách đơn đã nộp | Đã có |
| So khớp CV | Xem mức phù hợp CV với tin tuyển dụng | Worker dùng từ khóa có bằng chứng, trọng số/ngưỡng cấu hình theo tin; đây là so khớp cục bộ, không phải quyết định tuyển dụng tự động |
| Thông báo và lời mời | Nhận thông báo, gồm lời mời phỏng vấn từ nhà tuyển dụng | Đã có |
| Hộp thư người dùng | Xem hội thoại với nhà tuyển dụng, gửi tin nhắn và đánh dấu đã đọc | Đã có; đây là luồng riêng với trò chuyện AI sau luyện |

## Cổng nhà tuyển dụng

| Nhóm | Tính năng hiện có | Trạng thái hiện tại |
|---|---|---|
| Tài khoản | Đăng ký, đăng nhập, làm mới phiên và đăng xuất | Đã có |
| Tổ chức | Tạo/cập nhật tổ chức và xem trạng thái xác minh | Đã có |
| Tin tuyển dụng | Tạo, sửa, tìm kiếm, đăng và đóng tin | Đã có; chỉ tổ chức đã xác minh mới được đăng |
| Tổng quan | Xem hoạt động và số liệu của nhà tuyển dụng/tổ chức | Đã có |
| Danh sách ứng viên | Xem người đã ứng tuyển vào tin đang chọn | Đã có; hiện tập trung vào ứng viên đã nộp đơn |
| Xem xét ứng viên | Xem thông tin CV, điểm phù hợp, trạng thái đơn và điểm luyện tập | Đã có; không hiển thị phân phối biểu cảm cá nhân cho nhà tuyển dụng |
| Xử lý đơn | Mời phỏng vấn, đưa vào danh sách ngắn hoặc từ chối | Đã có |
| Nhắn tin | Bắt đầu hội thoại từ hồ sơ ứng viên | Đã nối với hội thoại của đơn ứng tuyển và mở đúng luồng trong Hộp thư |
| Hộp thư | Xem hội thoại, gửi tin, đánh dấu đã đọc và nhận cập nhật mới | Đã có; đồng bộ bằng cách hỏi Worker theo dấu vị trí |
| Tiêu chí so khớp CV | Cấu hình trọng số kỹ năng bắt buộc/ưu tiên/ngữ cảnh và ngưỡng phù hợp | Đã nối giao diện, API và thuật toán; tổng trọng số phải bằng 100%; nếu một nhóm không có tiêu chí, Worker phân bổ lại tỷ trọng cho nhóm còn lại |
| Cài đặt | Quản lý hồ sơ, tổ chức, thông báo và ngôn ngữ | Đã có |

## Cổng quản trị

| Nhóm | Tính năng hiện có | Trạng thái hiện tại |
|---|---|---|
| Tài khoản quản trị | Đăng nhập; khởi tạo tài khoản quản trị đầu tiên trên môi trường thật | Đã có |
| Tổng quan | Xem số liệu hoạt động chung | Đã có; số liệu lượt chạy/lỗi/độ trễ/chi phí hiển thị trong mục AI và bộ dữ liệu |
| Người học | Tìm kiếm, xem hồ sơ và xuất danh sách CSV | Đã có |
| Bảng xếp hạng | Theo dõi thứ hạng công khai | Đã có |
| Xác minh tổ chức | Duyệt, xác minh hoặc đình chỉ tổ chức | Đã có |
| Kiểm duyệt tin | Xem, đăng hoặc đóng tin tuyển dụng | Đã có |
| Báo cáo | Lọc khoảng thời gian, xem hoạt động và xuất báo cáo CSV | Đã có |
| Nhật ký kiểm toán | Xem và xuất các sự kiện quản trị | Đã có |
| Quản trị dữ liệu AI | Xuất dữ liệu nghiên cứu đã được cho phép và xem hàng đợi media đã lưu | Đã có; hàng đợi xuất media tải lên và tín hiệu tổng hợp giọng nói/camera từ phiên hoàn tất có đồng ý nghiên cứu hiện hành; tín hiệu khuôn mặt còn cần đồng ý chấm camera đúng phiên bản; không xuất transcript/video realtime |
| Trạng thái AI | Xem số lượt chạy, lỗi, độ trễ trung bình và chi phí | Đã nối telemetry; chi phí báo chưa đủ dữ liệu khi nhà cung cấp chưa khai báo giá |
| Xuất dữ liệu | Tải dữ liệu nghiên cứu/media | NDJSON được tải với phần mở rộng `.ndjson` |
| Ngôn ngữ | Nhập danh mục bản dịch, chọn locale và dùng bản dịch trên hai cổng web | Đã nối; catalog mặc định Việt/Anh, nhập nhiều locale từ Excel/CSV/JSON, locale đã nhập được chọn ở hai cổng và dùng tiếng Anh làm fallback |
| Cài đặt | Quản lý hồ sơ, thông báo và ngôn ngữ | Đã có |

## Nền tảng dùng chung

- **Một hệ thống máy chủ trên môi trường thật:** ứng dụng người học và hai cổng web cùng gọi Cloudflare Worker; dữ liệu nằm trong D1, tệp ở KV và công việc nền chạy qua Queue.
- **Phân quyền:** API xác thực tài khoản, giới hạn dữ liệu theo chủ sở hữu và kiểm tra vai trò người học/nhà tuyển dụng/quản trị viên.
- **Xử lý nền:** tạo câu hỏi, chấm phiên, so khớp CV và xử lý bản ghi hình ảnh.
- **Đồng bộ:** thông báo/sự kiện được lấy qua `/realtime/poll` có xác thực.
- **Hai backend trong kho mã:** NestJS/PostgreSQL/BullMQ là hệ thống riêng để chạy song song hoặc trên máy cá nhân; các tính năng ở đó không tự động chạy trên Worker production.

## Ghi chú về mức độ hoàn thiện

Các luồng trong phạm vi mã đã nối giữa giao diện, Worker và D1. PDF scan được OCR cục bộ; hai cổng web dùng catalog có thể nhập và chọn locale; hàng đợi media có thể xuất tín hiệu tổng hợp đủ quyền mà không xuất media gốc. Ngày 2026-10-17 đã áp migration D1 `0004_ai_telemetry.sql`, phát hành Worker cùng hai cổng web lên production và xác nhận các trang/route SPA trả `200`, health/catalog API trả `200`, còn route Admin/Recruiter chưa đăng nhập trả `401`. Gemini chưa bật vì chưa có secret `GEMINI_API_KEY`; các luồng AI dùng fallback cục bộ. Còn cần nghiệm thu đăng nhập/quyền và nghiệp vụ bằng tài khoản thật, kiểm tra camera/micro/OCR trên thiết bị thật, và cấu hình chữ ký cùng bundle/application ID trước khi phát hành ứng dụng lên App Store/Play Store. Chi tiết nằm ở [người học](learner-mobile.md), [nhà tuyển dụng](recruiter-web.md), [quản trị](admin-web.md) và [API/dữ liệu](api-data.md).
