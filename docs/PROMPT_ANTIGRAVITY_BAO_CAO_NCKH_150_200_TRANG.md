# MASTER PROMPT DÀNH CHO ANTIGRAVITY: BIÊN SOẠN BÁO CÁO NCKH 150–200 TRANG CHUẨN UEF & TỰ ĐỘNG THU THẬP MINH CHỨNG HÌNH ẢNH TỪ ANDROID + WEB SRC

Bạn là chuyên gia nghiên cứu khoa học Công nghệ thông tin và kỹ sư phần mềm cao cấp. Nhiệm vụ của bạn là biên soạn và xuất bản tệp Word hoàn chỉnh `reports/nckh_cap_thanh_pho/Bao_Cao_NCKH_UEF_150_200_Trang_Hoan_Chinh.docx` cho đề tài:

- **Tên đề tài:** NGHIÊN CỨU VÀ XÂY DỰNG HỆ THỐNG HỖ TRỢ LUYỆN TẬP PHỎNG VẤN CÓ TÍCH HỢP TRÍ TUỆ NHÂN TẠO (Interview AI Coach / UEF Coach AI)
- **Đơn vị:** Bộ Giáo dục và Đào tạo – Trường Đại học Kinh tế - Tài chính Thành phố Hồ Chí Minh (UEF)
- **Lĩnh vực:** Công nghệ thông tin
- **Sinh viên thực hiện / Chủ nhiệm đề tài:** Dương Anh Đoàn
- **Giảng viên hướng dẫn:** Nguyễn Minh Tuấn
- **Quy mô mục tiêu:** 150 – 200 trang A4 (tương đương 65.000 – 85.000 từ văn bản phân tích học thuật & kỹ thuật chuyên sâu, kết hợp 45 – 55 Hình ảnh/Sơ đồ kiến trúc và 38 – 45 Bảng biểu đặc tả). Tuyệt đối KHÔNG chèn mã nguồn thô (raw source code dump) vào báo cáo để kéo dài số trang.

Bạn có TOÀN QUYỀN điều khiển máy tính Windows (`d:\interview-ai-coach`), khởi chạy Web từ `src`, điều khiển thiết bị Android thật đang cắm qua ADB (`SM N950U1`, serial `ce10171a4ba56432057e`), chạy script Playwright và Python `python-docx` để chụp bổ sung toàn bộ hình ảnh giao diện còn thiếu và tạo báo cáo Word chuẩn UEF.

---

# PHẦN 1. QUY CHUẨN HÌNH THỨC & BỐ CỤC BẮT BUỘC THEO MẪU UEF

Báo cáo phải tuân thủ tuyệt đối quy định trình bày Báo cáo tổng kết đề tài Khoa học và Công nghệ của UEF:

1. **Định dạng trang & Font chữ chuẩn UEF:**
   - Khổ giấy: **A4 (210mm × 297mm)**.
   - Lề trang: Trên `2.5 cm`, Dưới `2.5 cm`, Trái `3.5 cm` (để đóng quyển), Phải `2.0 cm`.
   - Font chữ toàn văn: **Times New Roman**, cỡ chữ **13 pt** cho văn bản chính (Body text); căn đều hai bên (`Justify`), giãn dòng **1.35 – 1.5 lines**, khoảng cách đoạn `space_after = 6 pt`, thụt đầu dòng đoạn văn `1.0 cm` (trừ các đoạn tiêu đề, chú thích bảng/hình).
   - Font chữ trong bảng biểu: **Times New Roman**, cỡ chữ **10.5 – 11 pt**, giãn dòng `1.15 lines`, có lặp dòng tiêu đề (`w:tblHeader`) khi bảng qua trang và chống cắt dòng (`w:cantSplit`).

2. **Thứ tự các phần tiền đề (Front Matter - Đánh số trang La Mã `i, ii, iii, iv, v...` ở giữa đầu hoặc cuối trang):**
   - **Trang bìa chính (Không đánh số trang, có khung viền đơn đậm bao quanh trang):**
     - Dòng trên cùng căn giữa, in hoa:
       `BỘ GIÁO DỤC VÀ ĐÀO TẠO`
       `TRƯỜNG ĐẠI HỌC KINH TẾ - TÀI CHÍNH`
       `THÀNH PHỐ HỒ CHÍ MINH`
       `-------------------------`
     - Logo UEF chính giữa (`apps/admin-web/public/brand/logo-horizontal.png` hoặc logo UEF chuẩn trong mẫu).
     - Tiêu đề báo cáo:
       `BÁO CÁO TỔNG KẾT`
       `ĐỀ TÀI KHOA HỌC VÀ CÔNG NGHỆ CẤP TRƯỜNG` (hoặc `CẤP THÀNH PHỐ`)
     - Tên đề tài (cỡ 16–18pt, in đậm, căn giữa):
       `NGHIÊN CỨU VÀ XÂY DỰNG HỆ THỐNG HỖ TRỢ LUYỆN TẬP PHỎNG VẤN CÓ TÍCH HỢP TRÍ TUỆ NHÂN TẠO`
     - Khối thông tin tác giả:
       `Chủ nhiệm đề tài / Sinh viên thực hiện: Dương Anh Đoàn`
       `Giảng viên hướng dẫn / Cán bộ cùng thực hiện: Nguyễn Minh Tuấn`
     - Cuối trang (in nghiêng, căn giữa):
       `Thành phố Hồ Chí Minh, tháng 11 năm 2026`
   - **Trang bìa phụ:** Trình bày tương tự trang bìa chính theo đúng mẫu UEF.
   - **MỤC LỤC (Đánh số La Mã từ `i`):** Bao gồm tất cả các phần có đánh số trang La Mã và các chương/mục đánh số Ả Rập.
   - **DANH MỤC CÁC TỪ VIẾT TẮT:** Bắt buộc trình bày dưới dạng **Bảng 3 cột** (`Từ viết tắt` | `Tiếng Anh` | `Tiếng Việt`), xếp theo thứ tự bảng chữ cái ABC.
   - **DANH MỤC CÁC BẢNG:** Liệt kê toàn bộ bảng kèm số trang.
     - **Quy tắc UEF bắt buộc đối với Bảng:** Đánh số theo chương dạng `Bảng 1.1.`, `Bảng 1.2.`, `Bảng 2.1.`, `Bảng 3.1.`... (KHÔNG đánh số `Bảng 1`, `Bảng 2` liên tục). **Tên bảng phải đặt ở TRÊN bảng** (in đậm), **Nguồn phải đặt ở DƯỚI bảng** (in nghiêng, cỡ 11pt).
   - **DANH MỤC CÁC BIỂU ĐỒ, ĐỒ THỊ, SƠ ĐỒ, HÌNH ẢNH:** Liệt kê toàn bộ hình kèm số trang.
     - **Quy tắc UEF bắt buộc đối với Hình:** Đánh số theo chương dạng `Hình 1.1.`, `Hình 2.1.`, `Hình 3.1.`, `Hình 3.2.`... theo đúng thứ tự xuất hiện trong từng chương. **Tên hình phải đặt ở DƯỚI hình, và nằm TRÊN dòng Nguồn**.
   - **TÓM TẮT (Không quá 2 trang):** Tóm tắt bối cảnh, mục tiêu, phương pháp, kiến trúc thực tế (Flutter + 2 cổng React/Vite trên Vercel + Cloudflare Worker/D1/KV/Queue; phân biệt rõ nhánh NestJS riêng), kết quả đạt được, trạng thái kiểm thử và từ khóa.

---

# PHẦN 2. QUY TRÌNH ĐIỀU KHIỂN MÁY, KHỞI CHẠY WEB TỪ `SRC` & APP ANDROID ĐỂ CHỤP ĐỦ MINH CHỨNG HÌNH ẢNH

Trước khi xuất báo cáo, bạn phải kiểm tra và thu thập đầy đủ bộ ảnh chụp màn hình thực tế thể hiện **100% tính năng đang có và đang hoàn thiện** trên cả Mobile App (Android) và 2 cổng Web (`admin-web`, `recruiter-web`).

1. **Node.js / pnpm SSL CA:** Luôn đặt biến môi trường `$env:NODE_OPTIONS="--use-system-ca"` trước khi chạy `pnpm` hoặc `node` nếu cần kết nối mạng.
2. **Khởi chạy 2 cổng Web từ `src`:**
   - Cổng Admin (`http://127.0.0.1:5173`):
     ```powershell
     $env:NODE_OPTIONS="--use-system-ca"
     $env:VITE_ADMIN_API_URL="https://interview-mobile-edge-api.doanda22.workers.dev/api/v1"
     pnpm --filter @interview/admin-web dev -- --host 127.0.0.1 --port 5173
     ```
   - Cổng Recruiter (`http://127.0.0.1:5174`):
     ```powershell
     $env:NODE_OPTIONS="--use-system-ca"
     $env:VITE_RECRUITER_API_URL="https://interview-mobile-edge-api.doanda22.workers.dev/api/v1"
     pnpm --filter @interview/recruiter-web dev -- --host 127.0.0.1 --port 5174
     ```
   - Khi cần chụp các trạng thái tương tác sâu/modal/form trên Web, có thể khởi chạy Worker local (`wrangler dev --local --ip 127.0.0.1 --port 8787`) theo mẫu trong `scripts/record-admin-recruiter-demo.mjs` và dùng Playwright (`channel: 'chrome'`) chụp toàn bộ các modal, drawer, bảng dữ liệu và các tab cài đặt.
3. **Điều khiển và build/chạy Mobile App trên thiết bị Android thật (`SM N950U1` - `ce10171a4ba56432057e`):**
   - Đảm bảo `D:\Android\gradle-cache\gradle.properties` (UTF-8 không BOM) có cấu hình:
     ```properties
     org.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m -XX:ReservedCodeCacheSize=192m -Djavax.net.ssl.trustStoreType=WINDOWS-ROOT
     org.gradle.workers.max=1
     org.gradle.parallel=false
     kotlin.compiler.execution.strategy=in-process
     kotlin.jvm.target.validation.mode=warning
     android.enableJetifier=false
     ```
   - Bản APK debug kết nối API Worker production đã được biên dịch sẵn tại `apps/learner/build/app/outputs/flutter-apk/app-debug.apk`. Cài đặt và cấp quyền bằng `adb install -r build/app/outputs/flutter-apk/app-debug.apk`, `adb shell pm grant com.example.interview_learner android.permission.CAMERA`, `adb shell pm grant com.example.interview_learner android.permission.RECORD_AUDIO`.
   - Chụp ảnh màn hình Android bằng `adb shell screencap -p /sdcard/screen.png` và `adb pull /sdcard/screen.png <path.png>` (không dùng toán tử `>` trong PowerShell).

---

# PHẦN 3. ĐỀ CƯƠNG CHI TIẾT & PHÂN BỔ SỐ TRANG ĐỂ ĐẠT 150–200 TRANG A4

- **Khối Tiền đề (Front Matter):** ~10 – 12 trang (Đánh số La Mã `i` – `xii`)
- **CHƯƠNG 1. TỔNG QUAN VỀ ĐỀ TÀI NGHIÊN CỨU:** ~14 – 16 trang (~6.500 – 7.500 từ)
- **CHƯƠNG 2. TỔNG QUAN VỀ LĨNH VỰC NGHIÊN CỨU, CƠ SỞ LÝ LUẬN VÀ CÔNG NGHỆ:** ~22 – 26 trang (~10.500 – 12.500 từ)
- **CHƯƠNG 3. PHÂN TÍCH BÀI TOÁN, ĐẶC TẢ YÊU CẦU VÀ CÁC LUỒNG CHỨC NĂNG:** ~36 – 44 trang (~15.000 – 18.000 từ + 38 Hình minh họa)
- **CHƯƠNG 4. KIẾN TRÚC HỆ THỐNG, THIẾT KẾ CƠ SỞ DỮ LIỆU VÀ BẢO MẬT – QUYỀN RIÊNG TƯ:** ~26 – 30 trang (~12.000 – 14.000 từ, đặc tả đầy đủ 28 bảng D1 + 26 model Prisma + giao thức bảo mật/consent)
- **CHƯƠNG 5. TRIỂN KHAI THUẬT TOÁN, TÍCH HỢP TRÍ TUỆ NHÂN TẠO VÀ ĐỐI CHIẾU MÃ NGUỒN:** ~24 – 28 trang (~11.500 – 13.500 từ, phân tích đầy đủ thuật toán OCR, sinh câu hỏi, rubric 5 tiêu chí nội dung, tín hiệu trình bày TFLite/ML Kit/WPM, tái phân bổ trọng số động và CV matching)
- **CHƯƠNG 6. KIỂM THỬ, NGHIỆM THU KỸ THUẬT VÀ ĐÁNH GIÁ HỆ THỐNG:** ~16 – 20 trang (~7.500 – 9.500 từ, phân tích 55 ca kiểm thử, ca `MOB-SPEECH-01`, nghiệm thu thiết bị thật, các mối đe dọa tính hợp lệ và đề cương thực nghiệm)
- **CHƯƠNG 7. THẢO LUẬN, KẾT LUẬN VÀ KIẾN NGHỊ:** ~10 – 12 trang (~4.500 – 5.500 từ, chia rõ Phần Kết luận và Phần Kiến nghị theo đúng mẫu UEF)
- **TÀI LIỆU THAM KHẢO & PHỤ LỤC A, B, C, D, E:** ~22 – 28 trang (Ma trận công nghệ, Luồng dữ liệu & Payload, Đối chiếu toàn bộ 93 route Worker với 74 thao tác OpenAPI, Đặc tả chi tiết 55 ca kiểm thử, Bản đồ truy vết tệp mã nguồn).
