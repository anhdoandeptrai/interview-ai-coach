# Prompt tiếng Việt hoàn thiện toàn bộ UI mobile trên Stitch

Dán prompt dưới đây vào project Stitch hiện có: https://stitch.withgoogle.com/projects/15503476953920862192

```text
Hãy tiếp tục thiết kế ứng dụng mobile Interview AI Coach trong project Stitch hiện có này:
https://stitch.withgoogle.com/projects/15503476953920862192

Trước tiên, hãy xem các màn hình người dùng đã tạo trong project và kế thừa chúng. Hãy chỉnh sửa hoặc phát triển tiếp các màn hình ngay trong project này; không tạo project mới, không đổi sang ý tưởng ứng dụng khác, không tạo giao diện web, quản trị viên hoặc nhà tuyển dụng. Mọi màn hình phải dựa trên các tính năng thật được liệt kê dưới đây.

QUAN TRỌNG VỀ ĐIỀU HƯỚNG
Ứng dụng hiện có đúng 5 tab chính khi đã đăng nhập: Trang chủ, Luyện tập, Việc làm, Tin nhắn và Hồ sơ. Không thêm tab Lịch sử, Tiến độ, Bảng xếp hạng hoặc tab nào khác. Một số màn hình có mã nguồn nhưng chưa được nối vào luồng app; các màn đó được liệt kê riêng bên dưới. Nếu thiết kế chúng, phải ghi rõ là màn hình độc lập/chưa kết nối, không thể hiện chúng như một luồng đang hoạt động.

HỆ THỐNG THIẾT KẾ
Xanh dương và trắng phải là hai màu chủ đạo, chiếm phần lớn giao diện: xanh cobalt đậm #1E40AF và xanh tương tác #3B82F6 cho hành động/trạng thái đang chọn; nền xanh/slate nhạt #F8FAFC, bề mặt trắng và chữ slate đậm #0F172A. Dùng đỏ theo màu logo UEF/logo hiện có làm màu nhấn thương hiệu để đồng bộ và nhận diện trường; hãy lấy sắc đỏ trực tiếp từ logo trong project nếu có thể. Đỏ chỉ dùng có kiểm soát cho điểm nhấn nhỏ như chi tiết thương hiệu, gạch chân, huy hiệu hoặc một số trạng thái quan trọng; không dùng đỏ làm màu nền/chủ đạo hoặc tô đỏ quá nhiều thành phần. Giữ các màu trạng thái dễ phân biệt: xanh teal cho thành công #10B981, hổ phách cho cảnh báo #F59E0B và đỏ lỗi có độ tương phản tốt. Không thay đổi màu hoặc làm biến dạng logo. Dùng Space Grotesk cho tiêu đề, Manrope cho nội dung và JetBrains Mono chỉ cho điểm số/chỉ số ngắn. Theo nhịp khoảng cách 8px, lề trang 16px, bo góc thẻ 16px, viền mảnh rõ ràng, đổ bóng tiết chế, tương phản tốt, vùng chạm tối thiểu 44px và vùng an toàn iOS/Android. Thiết kế ưu tiên điện thoại rộng 390px. Nội dung hiển thị bằng tiếng Việt tự nhiên, ngắn gọn. Biểu mẫu phải cuộn được, không bị bàn phím che và nút chính phải dễ chạm.

CÁC MÀN HÌNH ĐANG ĐƯỢC KẾT NỐI VÀ SỬ DỤNG

1. Khôi phục phiên đăng nhập
Hiển thị thương hiệu và trạng thái đang tải trong lúc ứng dụng khôi phục phiên đăng nhập đã lưu.

2. Đăng nhập
Có email, mật khẩu, nút hiện/ẩn mật khẩu, kiểm tra dữ liệu, lỗi trong biểu mẫu, trạng thái đang gửi, nút đăng nhập và liên kết sang tạo tài khoản.

3. Đăng ký
Có tên hiển thị, email, mật khẩu, xác nhận mật khẩu, kiểm tra dữ liệu, trạng thái lỗi/đang tạo tài khoản và nút quay lại đăng nhập.

Không tạo màn quên mật khẩu hoặc đăng nhập mạng xã hội vì ứng dụng hiện chưa có các luồng này.

4. Tab Trang chủ
Hiển thị lời chào, ảnh đại diện, chuông thông báo kèm số chưa đọc; nút bắt đầu luyện phỏng vấn hoặc thuyết trình; ba bài luyện nhanh gồm luyện phản xạ phỏng vấn 3 phút/3 câu, luyện tập trung 8 phút/5 câu và thuyết trình nhanh 5 phút/3 câu; thống kê hoạt động/số phiên trong tuần; việc làm nổi bật; bản xem trước ba người đứng đầu bảng xếp hạng công khai. Chạm vào người trong bảng xếp hạng có thể mở sheet hồ sơ với thứ hạng, điểm và số phiên đã hoàn thành. Giữ thanh điều hướng 5 tab hiện tại.

5. Tab Luyện tập
Giới thiệu luồng luyện tập dựa trên CV/tài liệu; chọn và tải PDF; hiển thị trạng thái tải lên, đang xử lý, sẵn sàng hoặc thất bại; tạo bộ câu hỏi; hiển thị phiên đã sẵn sàng và nút mở phòng luyện; số phiên và thời lượng luyện mục tiêu. Có trạng thái đang tải, rỗng và lỗi phù hợp.

Nút hiện có tên “review written” hiện chỉ hiển thị thông báo. Không thiết kế trình soạn câu trả lời hoặc màn luyện viết riêng, và không nói rằng câu trả lời viết được lưu.

6. Cấu hình phiên luyện
Cho chọn chế độ Phỏng vấn hoặc Thuyết trình; số câu 3, 5, 8 hoặc 10; thời lượng 3, 5, 8, 10, 15 hoặc 20 phút. Ngôn ngữ luyện tập hiện tại chỉ là Tiếng Việt. Ở chế độ Thuyết trình, cho chọn CV hoặc tài liệu thuyết trình làm nguồn nội dung. Có nút tạo phiên rõ ràng và trạng thái chọn/tải tài liệu, tạo câu hỏi khi cần.

7. Trạng thái tạo phiên
Thiết kế hộp thoại hoặc trạng thái gọn khi tài liệu và bộ câu hỏi đang được chuẩn bị. Không hiển thị kết quả hoàn thành giả.

8. Phòng luyện trực tiếp
Tạo biến thể Phỏng vấn và Thuyết trình với cùng một bố cục nhất quán. Hiển thị câu hỏi hiện tại, thứ tự/tiến độ câu hỏi, thời gian còn lại, hình xem trước camera trước, trạng thái mic/đang nghe, bản chép lời có thể chỉnh sửa, câu trả lời, bật/tắt camera, lưu/gửi câu trả lời và nút kết thúc. Thiết kế các trạng thái camera/mic đang khởi động, bị từ chối quyền, không khả dụng, thử cấp quyền lại, đã lưu câu trả lời và tiếp tục luyện bằng văn bản. Có hộp thoại xác nhận khi thoát/kết thúc.

Coaching trực tiếp chỉ được hiển thị như phản hồi, không tạo điểm số trực tiếp giả. Tín hiệu biểu cảm là tùy chọn, được xử lý trên thiết bị và chỉ xuất hiện nếu người dùng đã bật quyền đồng ý tương ứng. Phân tích giao tiếp bằng mắt hiện đang chờ/chưa khả dụng; phải ghi rõ trạng thái hoặc thể hiện là chưa có, không được giả vờ rằng phân tích đã thành công.

9. Báo cáo buổi luyện
Thiết kế riêng các trạng thái đang phân tích, phân tích thành công và thất bại/có thể thử lại. Chỉ hiện điểm tổng khi đã có dữ liệu; có tóm tắt, các tiêu chí chấm kèm bằng chứng, cấu phần điểm nội dung/cách trình bày, độ tin cậy hoặc trạng thái chưa đủ dữ liệu, điểm mạnh, nội dung cần cải thiện, trạng thái phân tích giọng nói/hình ảnh, tóm tắt biểu cảm tùy chọn và nút quay lại luyện tập. Dữ liệu đang chờ hoặc bị thiếu không được thể hiện thành điểm 0.

Báo cáo buổi đã hoàn tất có thể có phần chat hỏi đáp sau luyện: tin nhắn hiện có, ô nhập câu hỏi, trạng thái đang gửi và hộp thoại xác nhận xóa lịch sử chat. Có nút thử phân tích lại khi thất bại.

10. Tab Việc làm
Có ô tìm kiếm; bộ lọc Tất cả, Marketing, Công nghệ, Kinh doanh; sheet chọn bộ lọc; thẻ việc làm với chức danh, tổ chức, hình thức/nơi làm việc, phần mô tả ngắn, thẻ kỹ năng bắt buộc và trạng thái đã ứng tuyển. Khi có dữ liệu, hiển thị một số đơn ứng tuyển gần đây ở đầu trang. Có trạng thái đang tải, danh sách trống và lỗi kèm thử lại.

11. Sheet Chi tiết việc làm
Hiển thị chức danh, tổ chức, hình thức/nơi làm việc, mô tả, kỹ năng bắt buộc và ưu tiên, nút đối chiếu CV và nút ứng tuyển không qua phỏng vấn. Nếu đã ứng tuyển, hiển thị trạng thái đã gửi và vô hiệu hóa hành động ứng tuyển.

12. Kết quả đối chiếu CV
Chỉ hiển thị phần trăm phù hợp sau khi phân tích thành công. Giải thích điểm kỹ năng bắt buộc, kỹ năng ưu tiên và mức phù hợp ngữ cảnh vị trí; kỹ năng khớp/còn thiếu; trích dẫn bằng chứng trong CV; ngưỡng đủ điều kiện. Nếu đủ điều kiện, cho phép chọn cấu hình luyện tập và bắt đầu luyện cho vị trí đó. Có trạng thái đang phân tích, đang chờ và thất bại; không tự tạo phần trăm hoặc bằng chứng.

13. Tab Tin nhắn
Danh sách hội thoại với tên vị trí hoặc người tham gia, nội dung tin gần nhất và thời gian. Có thể tìm theo người tham gia/vị trí/nội dung tin. Có trạng thái đang tải, chưa có hội thoại và không tìm thấy kết quả. Không tự thêm số tin chưa đọc nếu giao diện hiện tại không cung cấp dữ liệu đó.

14. Màn hình Hội thoại
Hiển thị bong bóng tin nhắn gửi/nhận, thời gian, dấu đã đọc cho tin đã gửi, trạng thái đang tải hoặc chưa có tin, ô soạn và nút gửi không bị bàn phím che. Tin nhắn được làm mới định kỳ; chỉ cần chỉ báo làm mới nhẹ nhàng nếu hữu ích.

15. Sheet Thông báo
Các loại thông báo gồm tin nhắn, trạng thái ứng tuyển, phiên luyện sẵn sàng và trạng thái tổ chức. Có kiểu hiển thị chưa đọc, đánh dấu tất cả đã đọc, trạng thái đang tải và đã xem hết/chưa có thông báo. Thông báo lời mời phỏng vấn có thể dẫn đến tab Việc làm.

16. Tab Hồ sơ
Hiển thị thông tin tài khoản, email và thời lượng luyện mặc định; cho sửa tên hiển thị, số điện thoại và giới thiệu; có trạng thái lưu/đang lưu/lỗi. Bộ chọn ngôn ngữ giao diện gồm Tiếng Việt, English, 日本語, 한국어 và 中文. Có quản lý CV cá nhân: tải lên/thay thế và trạng thái đang xử lý/sẵn sàng. Có hành động đăng xuất.

Trong Hồ sơ có các tùy chọn quyền riêng tư: công khai email, giới thiệu, CV; cho phép nhà tuyển dụng nhắn tin; đồng ý dùng dữ liệu nghiên cứu; đồng ý cho Gemini xử lý văn bản; đồng ý dùng biểu cảm trong điểm readiness. Các lựa chọn AI cần có giải thích ngắn, chính xác và yêu cầu xác nhận trước khi bật. Không nói rằng ảnh, video, âm thanh hoặc dữ liệu khuôn mặt được gửi cho Gemini.

MÀN HÌNH PHỤ ĐÃ CÓ MÃ NGUỒN NHƯNG CHƯA NỐI VÀO LUỒNG APP

17. Màn hình Lịch sử luyện tập độc lập
Màn hình này có trong mã nguồn nhưng chưa được nối vào thanh điều hướng 5 tab. Danh sách có tên bộ câu hỏi, điểm nếu đã có (nếu chưa có thì hiển thị dấu gạch), tóm tắt khi có hoặc trạng thái phiên. Các dòng hiện chưa mở báo cáo khi chạm. Nếu thiết kế, ghi nhãn rõ “Màn hình độc lập — chưa nối vào app”; không thêm vào thanh tab và không tạo hành động mở báo cáo.

18. Màn hình Tiến độ/Bảng xếp hạng độc lập
Màn hình này có trong mã nguồn nhưng chưa được nối vào điều hướng. Nội dung gồm số phiên đã hoàn thành và bảng xếp hạng công khai với thứ hạng, tên, số phiên hoàn thành và điểm trung bình; có trạng thái đang tải/rỗng. Nếu thiết kế, ghi nhãn “Màn hình độc lập — chưa nối vào app”; không thêm tab mới, không tạo biểu đồ tiến độ không có trong sản phẩm. Trang chủ chỉ hiển thị thống kê tuần và bản xem trước top 3.

19. Màn hình Ghi video camera độc lập
Màn hình ghi hình camera chung có trong mã nguồn nhưng hiện không được gọi bởi bất kỳ luồng nào của app. Màn có camera preview, nhãn chế độ và câu hỏi tùy chọn, thông báo xin đồng ý ghi/tải video, nút bắt đầu/dừng ghi, trạng thái đang tải, lỗi/quyền camera và thử lại. Nếu thiết kế, ghi nhãn “Màn hình độc lập — chưa nối vào app”; không kết nối nó với luồng luyện tập và không giả định app hiện tại đang dùng màn này.

SƠ ĐỒ LUỒNG HIỆN TẠI
Đăng nhập ↔ Đăng ký → Trang chủ.
Trang chủ hoặc Luyện tập → Cấu hình phiên → Tải tài liệu/tạo câu hỏi → Phòng luyện trực tiếp → Báo cáo.
Việc làm → Chi tiết việc làm → Kết quả đối chiếu CV → nếu đủ điều kiện thì cấu hình luyện tập, hoặc ứng tuyển trực tiếp.
Tin nhắn → Hội thoại.
Chuông thông báo ở Trang chủ → Sheet Thông báo.
Hồ sơ → sửa thông tin, quyền riêng tư, quản lý CV, ngôn ngữ và đăng xuất.

QUY TẮC ĐỘ CHÍNH XÁC
Dùng nội dung mẫu tiếng Việt tự nhiên và phải ghi rõ đó là dữ liệu minh họa. Không bịa điểm số thật, tỷ lệ phù hợp CV, phản hồi nhà tuyển dụng, kết quả phân tích AI, kết quả ứng tuyển hoặc khả năng hiện chưa có. Không thêm trang thanh toán/gói đăng ký, quên mật khẩu, đăng nhập mạng xã hội, web, quản trị viên hay nhà tuyển dụng. Giữ nguyên kiến trúc điều hướng hiện tại, phân biệt rõ màn đang hoạt động với màn độc lập chưa kết nối.

KẾT QUẢ CẦN TẠO
Tạo bộ màn hình có tên rõ ràng cùng các trạng thái quan trọng trong chính project Stitch hiện có. Giữ các màn đang kết nối tách biệt với màn độc lập chưa kết nối. Tái sử dụng nhất quán các thành phần điều hướng, nút, biểu mẫu, thẻ, chip, chỉ báo trạng thái, sheet, hộp thoại và trạng thái tải/rỗng/lỗi. Đảm bảo tiếng Việt không bị cắt ở chiều rộng điện thoại và các nút chính nằm trong vùng an toàn màn hình.
```
