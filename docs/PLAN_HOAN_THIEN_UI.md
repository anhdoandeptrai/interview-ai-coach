# Kế hoạch hoàn thiện UI — UEF Coach AI

Ngày lập: 24/10/2026. Phạm vi: ứng dụng người học Flutter, cổng nhà tuyển dụng và cổng quản trị trong repo hiện tại. Ưu tiên đầu tiên là Home trên điện thoại theo ảnh người dùng gửi.

**Tiến độ 24/10/2026:** Home đã dùng logo UEF thật, có hero luyện tập, bài luyện nhanh, hoạt động tuần, việc làm và Top 3; nút Top 50 mở danh sách riêng. Màn kiểm tra thiết bị và phòng luyện đã chuyển camera dọc; phòng luyện hiện có camera tràn màn, câu hỏi/đồng hồ/quan sát mặt/biểu cảm ước lượng/lời nói nhận diện đặt nổi trong hình, mic bấm mới thu và không có nút tắt camera hay ô nhập tay. Đã kiểm tra trên Android thật và chạy `flutter analyze`, `flutter test`. Các màn mobile còn lại, Recruiter/Admin và nghiệm thu responsive vẫn thuộc giai đoạn tiếp theo.

## 1. Chẩn đoán từ ảnh và mã nguồn

| Vấn đề | Bằng chứng hiện tại | Hướng xử lý |
| --- | --- | --- |
| Home dồn nội dung lên nửa trên, phần dưới trước thanh tab trống lớn | `HomeTab` chỉ xếp bốn khối: lời chào, hoạt động tuần, việc làm, Top 3; ảnh cho thấy nội dung kết thúc sớm | Thiết kế lại thứ bậc nội dung và bổ sung ba bài luyện nhanh đã có trong đặc tả; dùng khoảng trắng có chủ đích, không kéo giãn thẻ hoặc bịa số liệu để lấp chỗ trống |
| Logo UEF hiển thị sai | `AppHeader` vẽ ô xanh với chữ `U`; asset `logo-horizontal.png` có sẵn nhưng chỉ dùng ở `AppBrand`; `logo-icon.png` là biểu tượng khác | Chuẩn hóa bộ logo UEF đã được duyệt; dùng biến thể phù hợp cho header nhỏ và lockup đầy đủ ở màn rộng, giữ nguyên tỷ lệ/màu và vùng an toàn |
| Chữ và vùng chạm quá nhỏ | Home có nhiều nhãn 9–11 px; nút chính cao 42 px, nút ở thẻ việc làm cao 34 px | Tăng thang chữ và vùng chạm, kiểm tra tiếng Việt dài và cỡ chữ hệ thống |
| Hành động trùng và thiếu cấp bậc | Hai thẻ chế độ và một CTA cùng bắt đầu phỏng vấn | Một hành động chính rõ ràng; thuyết trình và các bài luyện nhanh là lựa chọn phụ có nội dung cụ thể |
| “Xem Top 50” dẫn sai | `_Leaderboard.onSeeAll` đang nối với `onOpenPractice` | Mở danh sách xếp hạng đúng ngữ cảnh, hoặc đổi nhãn thành hành động đang có cho tới khi màn danh sách sẵn sàng |
| Trạng thái dữ liệu chưa rõ | Home lấy `history`, `opportunities`, `publicLeaderboard`, nhưng chủ yếu hiển thị dữ liệu hoặc rỗng, không phân biệt đầy đủ đang tải/lỗi | Thiết kế loading, empty, error, retry riêng từng khối; giữ dữ liệu thật, không dùng điểm/việc làm giả |

Tài liệu thiết kế hiện có (`design-system/interview-ai-coach/MASTER.md`, `design-system/stitch-full-mobile-prompt.md`) đã xác định Home gồm hero luyện tập, ba bài luyện nhanh, hoạt động tuần, việc làm và Top 3. Giữ năm tab: **Trang chủ, Luyện tập, Việc làm, Hộp thư, Hồ sơ**.

## 2. Định hướng UI thống nhất

- **Nhận diện:** cobalt `#1E40AF` cho hành động chính, xanh tương tác `#2563EB`, nền `#F8FAFC`, bề mặt trắng, chữ `#0F172A`. Đỏ UEF chỉ làm điểm nhấn thương hiệu hoặc trạng thái phù hợp. Chốt asset logo được phép dùng trước khi dựng mockup; không tự vẽ lại chữ UEF.
- **Chữ và khoảng cách:** Space Grotesk cho tiêu đề, Manrope cho nội dung, JetBrains Mono cho số ngắn. Mặc định nội dung 14–16 px, nhãn phụ không dưới 12 px khi đọc trên điện thoại; hệ 8 px, lề 16 px, thẻ bo 16–24 px. Kiểm tra dynamic text scale thay vì cố định mọi chiều cao.
- **Thành phần chung:** header, nút, thẻ, chip trạng thái, trường nhập, sheet, thông báo, danh sách, empty/error/loading, thanh tab. Một biến thể chính cho mỗi loại; tránh mỗi màn một kiểu bo góc, icon và khoảng cách.
- **Điều hướng:** năm tab hiện tại, trạng thái chọn rõ ràng, safe area iOS/Android, vùng chạm tối thiểu 44 × 44 px; không thêm tab mới chỉ để chứa lịch sử hoặc bảng xếp hạng.
- **Dữ liệu:** chỉ hiển thị số điểm, CV, công việc, kết quả AI và hoạt động khi API trả dữ liệu. Khi không có dữ liệu, đưa ra bước tiếp theo hữu ích.

## 3. Bố cục Home mục tiêu

1. **Header gọn:** logo UEF đúng phiên bản, tên “UEF Coach AI”, chuông có số chưa đọc, avatar. Logo được nhìn rõ mà không chiếm vùng dành cho tác vụ.
2. **Khối hành động đầu tiên:** lời chào theo tên, thông điệp ngắn theo trạng thái CV/phiên luyện, CTA “Bắt đầu luyện phỏng vấn”. Nếu có phiên đang dở, ưu tiên “Tiếp tục buổi luyện”. Luyện thuyết trình là hành động phụ rõ ràng.
3. **Ba bài luyện nhanh:** phỏng vấn phản xạ 3 phút/3 câu; luyện tập trung 8 phút/5 câu; thuyết trình nhanh 5 phút/3 câu. Mỗi mục hiển thị thời lượng, số câu, loại luyện và mở cấu hình với giá trị tương ứng; phải kiểm tra khả năng backend hỗ trợ trước khi nối.
4. **Hoạt động tuần:** số buổi và các ngày đã luyện, dựa trên `history`; trạng thái 0 buổi có lời mời bắt đầu. Không thêm biểu đồ hoặc chuỗi thành tích nếu không có dữ liệu.
5. **Việc làm nổi bật:** một vị trí thật với tên công ty và chi tiết thiết yếu. Chạm thẻ mở đúng vị trí hoặc trang Việc làm; nút luyện theo vị trí chỉ xuất hiện nếu luồng tương ứng thực sự sẵn sàng.
6. **Top 3 bảng xếp hạng:** thứ hạng, tên, điểm có nhãn rõ. Chạm người mở hồ sơ công khai; “Xem Top 50” mở danh sách thật hoặc tạm ẩn/đổi nhãn hợp lý.

Thiết kế Home ở 390 × 844 trước, rồi kiểm tra 360/430 px và màn cao/thấp. Mục tiêu là có nhịp cuộn tự nhiên và một phần khối tiếp theo xuất hiện ở cuối viewport; không đặt chỉ tiêu “lấp kín” bằng thẻ trang trí. Thanh tab luôn tách khỏi nội dung cuộn.

## 4. Các giai đoạn triển khai

| Giai đoạn | Công việc | Đầu ra và điều kiện hoàn thành | Ưu tiên |
| --- | --- | --- | --- |
| 0. Khóa phạm vi và asset | Kiểm kê màn/luồng đang chạy, trạng thái API, asset logo, thiết kế Stitch; lập danh sách nội dung hiện có và nội dung cần bổ sung | Sơ đồ màn hình, inventory component và bộ logo UEF đã xác nhận nguồn/quy cách | P0 |
| 1. Thiết kế hệ thống | Tạo mockup Home đầy đủ và các trạng thái có dữ liệu/rỗng/lỗi; định nghĩa tokens, thang chữ, icon, kích thước chạm, quy tắc responsive; thiết kế mẫu cho các màn còn lại | Bộ thiết kế được duyệt, đủ chi tiết để triển khai, không chỉ một màn hero | P0 |
| 2. Sửa Home và nhận diện | Thay header chữ `U`, thiết kế lại hero, bài luyện nhanh, tuần, việc làm, Top 3; sửa đích “Top 50”, xử lý trạng thái tải/lỗi | Home khớp mockup trên iOS/Android; mọi CTA dẫn đúng luồng, không có chữ bị cắt hoặc khoảng trống vô nghĩa | P0 |
| 3. Hoàn thiện app người học | Đồng bộ Đăng nhập, Luyện tập/cấu hình/kiểm tra thiết bị/phòng luyện/kết quả, Việc làm/chi tiết/đối chiếu CV, Hộp thư/hội thoại/thông báo, Hồ sơ/CV/quyền riêng tư; thiết kế các màn phụ theo đúng trạng thái kết nối | Một hệ UI thống nhất trên toàn bộ luồng người học; loading, empty, error, success đầy đủ | P1 |
| 4. Đồng bộ hai cổng web | Rà soát logo và shell chung, dashboard, bảng dữ liệu, form, drawer, modal, responsive của Recruiter và Admin; loại KPI/biểu đồ giả hoặc ghi nhãn minh họa, nối các hành động đã có API | Recruiter và Admin dùng cùng nhận diện UEF, bố cục nhất quán, thao tác có phản hồi thật | P1 |
| 5. Nghiệm thu | So sánh mockup và ảnh runtime từng màn/trạng thái, kiểm tra luồng chính, accessibility, bản dịch và thiết bị; sửa sai lệch trước bàn giao | Bộ ảnh QA, checklist đạt/chưa đạt, các lỗi còn lại được ghi rõ | P0/P1 |

Ước lượng sơ bộ cho một người triển khai sau khi chốt logo và mockup: giai đoạn 0–1 khoảng 2–3 ngày làm việc, Home khoảng 2–3 ngày, các màn mobile còn lại khoảng 5–8 ngày, hai cổng web khoảng 4–7 ngày, nghiệm thu và sửa sai lệch khoảng 2–3 ngày. Tổng khoảng **15–24 ngày làm việc**; cần cập nhật sau khi kiểm kê đầy đủ các trạng thái và API ở giai đoạn 0. Có thể làm cổng web song song với mobile nếu có người triển khai riêng.

## 5. Checklist theo luồng

### App người học

- Đăng nhập và chuyển sang Home: logo rõ, form dùng được khi bàn phím mở, lỗi được giải thích.
- Home → bài luyện nhanh/phiên tiêu chuẩn → cấu hình → kiểm tra thiết bị → phòng luyện → báo cáo: nút, tên chế độ, thời lượng và số câu nhất quán; các bước đang xử lý có phản hồi.
- Home/Việc làm → chi tiết → đối chiếu CV → ứng tuyển hoặc luyện theo vị trí: phân biệt kết quả thật, đang tính, lỗi và thiếu CV.
- Hộp thư → hội thoại và chuông → thông báo: badge, thời gian, chưa đọc/đã đọc, cuộn và bàn phím đúng.
- Hồ sơ → sửa thông tin, quản lý CV, ngôn ngữ, quyền riêng tư: trạng thái lưu, lỗi và xác nhận các quyền AI đúng nội dung.

### Cổng nhà tuyển dụng

- Dashboard và điều hướng; danh sách/tạo/sửa/đăng/đóng bài tuyển; ứng viên và chi tiết; hội thoại; cài đặt tổ chức.
- Kiểm tra dữ liệu KPI, filter/search, trạng thái bảng rỗng và responsive ở màn hình hẹp.

### Cổng quản trị

- Dashboard, người học/bảng xếp hạng, duyệt tổ chức, kiểm duyệt, báo cáo, AI/dataset, cài đặt.
- Kiểm tra tính trung thực của số liệu/biểu đồ, export/import/save, quyền truy cập và phản hồi sau thao tác.

## 6. Tiêu chí nghiệm thu cuối

- Logo UEF dùng từ asset đã duyệt, không kéo méo/cắt cụt; xuất hiện nhất quán tại app và hai cổng web.
- Tất cả màn chính có hierarchy rõ, chữ tiếng Việt đọc được, không overflow ở 360/390/430 px, safe area và bàn phím đúng; web dùng được tại 768/1024/1440 px.
- CTA và điều hướng dẫn đúng màn, không có nhãn hứa hẹn chức năng chưa tồn tại; vùng chạm tối thiểu 44 px, nút chính tối thiểu 48 px.
- Loading/empty/error/retry có mặt ở các vùng dùng API; không có điểm, tỷ lệ CV, kết quả AI hoặc KPI giả được trình bày như dữ liệu thật.
- `flutter analyze`, các test liên quan, build web và smoke test luồng chính đạt; ảnh runtime được đối chiếu trực tiếp với mockup đã chốt cho từng màn quan trọng.

## 7. Thứ tự thực hiện đề xuất

Thực hiện giai đoạn **0 → 1 → 2** trước để xử lý ngay Home và logo; sau đó **3 → 4 → 5**. Nếu cần chia bản phát hành: bản đầu gồm hệ thiết kế, Home và các luồng mobile liên quan; bản tiếp theo đồng bộ toàn app và hai cổng web. Mọi giai đoạn cần bám theo dữ liệu/khả năng thực tế của backend, không thiết kế thêm chức năng giả để làm màn hình đầy hơn.
