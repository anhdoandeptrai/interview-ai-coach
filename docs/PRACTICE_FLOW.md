# Luồng luyện phỏng vấn và thuyết trình

> **Phạm vi tài liệu:** hành trình và rubric được phát triển trong backend NestJS + BullMQ; Cloudflare Worker production hiện cũng thực hiện tạo câu hỏi, chấm nội dung/đa tín hiệu và chat với các fallback tương ứng. Worker chỉ có Gemini tùy chọn cho văn bản; cấu hình JSON HTTP, trích nguồn theo trang và các mô hình đã học trong nhánh NestJS không tự chạy trên Worker. Xem [wiki kiến trúc](wiki/architecture.md), [API/dữ liệu](wiki/api-data.md) và [tình trạng tính năng](wiki/feature-status.md) để biết hành vi production.

## Luồng sản phẩm

1. Người học chọn **Phỏng vấn** hoặc **Thuyết trình**, chọn tiếng Việt hoặc tiếng Anh, số câu hỏi và thời lượng.
2. Người học cung cấp CV riêng cho phỏng vấn hoặc PDF slide riêng cho thuyết trình. Danh sách tài liệu trả về cả hai loại; API và worker kiểm tra mode có khớp với loại tài liệu trước khi tạo câu hỏi. Worker trích xuất văn bản theo từng trang rồi sinh bộ câu hỏi.
3. Khi vào phòng luyện, câu trả lời được nhận dạng giọng nói thành văn bản và tự lưu theo từng câu. Người học có thể sửa transcript trước khi lưu; phần sửa tay không được tính thành tín hiệu giọng nói. Nếu thoát giữa chừng, câu trả lời hiện tại cũng được lưu trước khi rời phòng.
4. Camera phân tích khuôn mặt trên thiết bị. Nhãn biểu cảm ước tính và độ tin cậy xuất hiện trên preview; góp ý về hướng nhìn, tư thế đầu và tốc độ nói hiển thị bên dưới camera. Ứng dụng chỉ gửi câu trả lời và các số liệu coaching tổng hợp lên API; luồng phòng luyện không tải video hoặc âm thanh thô lên API.
5. Khi kết thúc, ứng dụng lưu câu trả lời cuối, gửi coaching summary có idempotency key rồi mới hoàn tất phiên. Worker chấm điểm bất đồng bộ.
6. Trang kết quả cập nhật trạng thái tới khi chấm xong hoặc lỗi. Người học có thể yêu cầu chạy lại khi worker thất bại. Chat sau buổi luyện chỉ mở khi điểm đã sẵn sàng; nếu đánh giá lỗi, trang cho phép chạy lại.
7. Chat giữ lịch sử theo phiên. Gemini cần được cấu hình ở backend và người học bật consent văn bản; nếu không, hệ thống dùng coach local.

## AI hiện phân tích gì

### Sinh câu hỏi

- Mặc định `AI_PROVIDER=local-v1`: trích các từ khóa xuất hiện thường xuyên trong văn bản rồi chọn prompt theo bộ mẫu phỏng vấn hoặc thuyết trình. Bộ mẫu hỗ trợ tối đa 10 câu riêng biệt trước khi cần lặp prompt.
- Worker production dùng Gemini để sinh JSON khi đã đặt `GEMINI_API_KEY`, `GEMINI_MODEL` và người học đồng ý `external-text-ai.v1`; Worker che tên hiển thị, email, số điện thoại và URL trước khi gửi. Nếu thiếu điều kiện hoặc provider lỗi, Worker dùng câu hỏi cục bộ bám theo đoạn văn bản tài liệu.
- Backend NestJS/BullMQ hỗ trợ Gemini hoặc JSON HTTP theo cấu hình riêng; đồng ý văn bản có phiên bản hiện hành là điều kiện cần.
- Với PDF có text theo trang, câu hỏi local chỉ nhận `sourcePage` khi từ khóa của tài liệu khớp với nội dung một trang. Gemini được yêu cầu trích đúng trang làm căn cứ. Worker loại số trang không tồn tại.
- Trích nguồn theo trang thuộc luồng NestJS/BullMQ; Worker hiện lưu văn bản trích xuất chung và chưa trả nguồn theo trang.
- Chế độ thuyết trình tập trung vào luận điểm, giá trị với khán giả, bằng chứng, chuyển ý, phần kết và hỏi đáp. Chế độ phỏng vấn tập trung vào kinh nghiệm, quyết định, hành động, kết quả, xử lý vấn đề và phối hợp.

### Chấm nội dung

Rubric local tính điểm có thể lặp lại từ câu trả lời đã lưu:

| Hạng mục | Trọng số | Phân tích |
|---|---:|---|
| Coverage | 30% | Tỷ lệ câu có câu trả lời |
| Specificity | 25% | Ví dụ/số liệu và bằng chứng; phỏng vấn còn xét bối cảnh và hành động, thuyết trình xét luận điểm và liên hệ khán giả |
| Structure | 20% | Số câu, đoạn và từ chỉ trình tự; rubric thuyết trình xét thêm câu chuyển ý và phần kết |
| Clarity | 15% | Độ dài câu ước tính và một số từ đệm nhận diện được |
| Concision | 10% | Độ dài văn bản câu trả lời |

Khi được đồng ý, Gemini có thể chấm specificity, structure, clarity và concision dựa trên văn bản. Coverage vẫn do worker tính; Gemini không được suy diễn cảm xúc, tính cách, giọng nói hay khuôn mặt. Thuyết trình có tiêu chí và nhãn riêng. Nếu không có consent hợp lệ, worker dùng rubric local.

Worker production gọi Gemini cho bốn chiều nội dung trên khi có cấu hình và đồng ý; coverage luôn do Worker tính từ số câu có nội dung trên tổng số câu hỏi. Nếu Gemini lỗi hoặc không được bật, Worker dùng rubric cục bộ cùng trọng số, có tiêu chí cụ thể cho phỏng vấn/thuyết trình.

### Tín hiệu giọng nói

- **Tốc độ nói (WPM):** số token cách nhau bằng khoảng trắng trong transcript chia cho thời lượng nói ước tính từ thời điểm các transcript cập nhật; kết quả được giới hạn ở 240. Chưa có VAD nên đây là ước tính, không phải phép đo âm học chính xác. Với tiếng Việt, các token này thường là âm tiết chứ không phải từ đã phân đoạn; vì vậy WPM hiện chưa được tính vào điểm tiếng Việt cho đến khi có phân đoạn và ngưỡng đã hiệu chuẩn.
- **Khoảng ngắt:** khoảng thời gian giữa các cập nhật transcript có từ mới; khoảng trên 1,2 giây được tính là ngắt. Tỷ lệ ngắt bằng thời lượng ngắt chia cho thời lượng nói cộng thời lượng ngắt. Khoảng giữa hai câu hỏi được loại bỏ.
- **Từ đệm:** đếm một số từ/nhóm từ như “ừm”, “ờ”, “um”, “uh”, “kiểu như”, “như là”, “you know”, “sort of” và chia cho số từ. Từ “như” đứng riêng không bị tính.
- Nội dung dùng để chấm là transcript được nhận dạng, không phải waveform; hệ thống chưa phân tích âm lượng, cao độ, phát âm hay ngữ điệu.

### Tín hiệu hình ảnh trên thiết bị

- Camera lấy mẫu khoảng 5 khung hình/giây. ML Kit ước lượng hướng mặt; yaw/pitch được dùng làm **xấp xỉ hướng nhìn về camera** và thay đổi tư thế đầu, không phải theo dõi mắt chính xác.
- TFLite phân loại 7 mẫu biểu cảm trên crop khuôn mặt ngay trên thiết bị. Worker chỉ dùng phân phối tổng hợp; không gán nhãn cảm xúc bên trong.
- Biên độ biểu cảm dùng entropy Shannon đã chuẩn hóa trên 7 lớp. Đây là độ đa dạng mẫu quan sát được; điểm cao hơn không có nghĩa là người học đang vui hoặc phù hợp hơn trong mọi tình huống.
- Chỉ đưa tín hiệu khuôn mặt vào điểm khi consent hiện hành được bật và tỷ lệ khung hình nhận diện mặt đạt ít nhất 25%. Phân phối biểu cảm cần ít nhất 5 mẫu, confidence trung bình ít nhất 0,55 và tổng phân phối xấp xỉ 1.
- Worker gắn phiên bản `facial-scoring-consent.v2` khi lưu summary hợp lệ. Khi người học thu hồi quyền, Worker xóa trường khuôn mặt khỏi summary đã lưu và xếp phiên hoàn tất vào hàng đợi chấm lại.

## Cách ghép điểm

- Mục tiêu phỏng vấn: **70% nội dung / 30% delivery**.
- Mục tiêu thuyết trình: **60% nội dung / 40% delivery**.
- Delivery được chia theo trọng số gốc: hướng nhìn 8, tư thế đầu 6, biểu cảm 6, tốc độ nói 6, khoảng ngắt/từ đệm 4 (tổng 30). Nếu thiếu tín hiệu, phần delivery thực tế giảm theo tỷ lệ tín hiệu có; trọng số còn lại chuyển về nội dung. Ví dụ thuyết trình chỉ có các tín hiệu giọng nói (10/30) thì delivery nhận 13% và nội dung 87%, thay vì phóng đại giọng nói lên 40%.
- Nếu không có tín hiệu delivery hợp lệ, điểm chỉ dựa trên nội dung và trạng thái hiển thị là `INSUFFICIENT_DATA`.
- Phiên bản điểm được lưu cùng kết quả để phân biệt rubric phỏng vấn, rubric thuyết trình và phiên bản kết hợp mới.
- Worker áp dụng cùng tỷ trọng mục tiêu và tỷ trọng từng tín hiệu; chi tiết phiên bản `local-content+delivery.v3`/`gemini-content+delivery.v2` nằm trong `apps/mobile-edge-api/src/jobs.ts`.

## Giới hạn cần biết

- Ứng dụng Flutter trích lớp văn bản sẵn có trên thiết bị trước. Với PDF scan, ứng dụng Android/iOS raster hóa từng trang và dùng ML Kit Latin để OCR cục bộ (tối đa 100 trang); ảnh trang tạm được xóa sau khi xử lý và không gửi tới dịch vụ OCR. Worker nhận văn bản đã trích xuất, không nhận ảnh OCR.
- Hỏi đáp AI sau buổi luyện dùng ngôn ngữ của bộ câu hỏi khi gửi Gemini; phản hồi local cũng theo ngôn ngữ đó.
- Luồng hiện không phân tích bố cục slide, biểu đồ dạng ảnh, màu sắc, cỡ chữ, mật độ nội dung hay chất lượng thiết kế. Số trang chỉ làm căn cứ cho text trích xuất.
- Nhận dạng giọng nói đi qua dịch vụ hệ điều hành được `speech_to_text` cung cấp; việc nhận dạng chạy hoàn toàn trên thiết bị hay dùng dịch vụ hệ điều hành phụ thuộc thiết bị và cài đặt của người dùng.
- Tốc độ nói và khoảng ngắt phụ thuộc tần suất callback của hệ điều hành nhận dạng giọng nói. Cần hiệu chuẩn với thiết bị thật trước khi dùng cho đánh giá có hệ quả cao.
- Mô hình FER và góc mặt có sai số theo ánh sáng, góc máy, thiết bị và nhóm người. Tín hiệu này nên được xem là gợi ý luyện tập, không phải đánh giá năng lực tuyển dụng.
