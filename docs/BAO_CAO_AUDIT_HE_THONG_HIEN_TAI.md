# Báo cáo hiện trạng Interview AI Coach

**Thời điểm kiểm tra:** 15/09/2026 (Asia/Ho_Chi_Minh)  
**Phạm vi:** working tree hiện tại tại `/Users/ducdeptrai/Desktop/Interview`  
**Nguyên tắc:** chỉ ghi nhận những gì có bằng chứng từ source, build/test hoặc UI đã quan sát; không dùng số liệu demo làm số liệu vận hành.

![Bản đồ hệ thống hiện trạng](system-map-current.svg)

**Tài liệu plan và sơ đồ chức năng/UI:** [PLAN_KIEM_TRA_VA_SO_DO_CHUC_NANG_UI.md](PLAN_KIEM_TRA_VA_SO_DO_CHUC_NANG_UI.md) · [so-do-chuc-nang-ui-hien-tai.svg](so-do-chuc-nang-ui-hien-tai.svg)

**Phụ lục ảnh UI runtime:** ảnh web được chụp từ dashboard local sau khi đăng nhập bằng tài khoản seed; ảnh app được chụp từ iPhone 16 Simulator.

![Admin web dashboard](ui-screenshots/web-admin-dashboard.png)
![Recruiter web dashboard](ui-screenshots/web-recruiter-dashboard.png)
![Learner app home](ui-screenshots/app-home.png)

## 1. Kết luận ngắn

Hệ thống hiện có phạm vi chức năng rộng, gồm ba nhóm người dùng: Learner, Recruiter và University Admin. Sau khi bật hạ tầng local, API, worker, Admin web và Recruiter web đã chạy; login web và dashboard đã đọc dữ liệu thật từ database.

Vẫn chưa nên trình bày hệ thống là “đã hoàn thiện toàn bộ” vì:

- Learner app đã chạy được trên iPhone 16 Simulator; tuy nhiên camera/microphone, recording và toàn bộ learner E2E chưa được nghiệm thu đầy đủ.
- Một số nút đã có trên giao diện nhưng chưa có xử lý thật; một số dashboard vẫn có giá trị hardcode.
- Voice/Vision model đang ở trạng thái `PENDING`; local media analyzer chỉ kiểm tra capture/readiness, không tạo ra chỉ số sinh trắc học.

Mức chính xác nhất là: **backend đã chạy và E2E API pass; hai web portal đã login/runtime được; app đã mở và đi qua Home/Practice/Jobs/Inbox/Profile trên simulator, nhưng một số flow mobile và UI action vẫn chưa nghiệm thu đầy đủ.**

## 2. Bằng chứng kiểm tra được

| Hạng mục | Kết quả hiện tại | Ý nghĩa |
|---|---|---|
| Admin web build | PASS | Vite build thành công |
| Recruiter web build | PASS | Vite build thành công |
| Workspace typecheck | PASS | API, worker, recruiter-web, admin-web không có lỗi TypeScript |
| Worker tests | PASS 11/11 | Rubric, provider, media boundary có test pass |
| Learner Flutter tests | PASS 4/4 | API model/privacy/media/realtime parser có test pass |
| `flutter analyze` | PASS | Không có issue phân tích tĩnh |
| API dev | PASS | API đang phục vụ tại port 3000 |
| API readiness | PASS | HTTP 200; `database:true`, `redis:true` |
| API E2E | PASS 4/4 suites | Auth, health, recruiter và practice đều pass |
| Worker | PASS | Đang lắng nghe queue `interview-jobs` |
| Admin UI login | PASS-RUNTIME | Login thành công; Dashboard đọc dữ liệu DB |
| Recruiter UI login | PASS-RUNTIME | Login thành công; Dashboard đọc dữ liệu DB |
| Learner app runtime | PASS-RUNTIME (partial) | Đã chạy trên iPhone 16 Simulator; camera/recording E2E chưa nghiệm thu |

Ảnh UI đã quan sát trong phiên audit gồm Login, Admin Dashboard/Learners/AI & Dataset/Settings, Recruiter Dashboard/Opportunities/Talent/Inbox/Settings và Learner Home/Practice/Jobs/Inbox/Profile. Bộ ảnh lưu tại thư mục `docs/ui-screenshots/`.

## 3. Bản đồ chức năng hiện có

### Learner

| ID | User story | Bằng chứng hiện tại | Trạng thái trung thực |
|---|---|---|---|
| L-01 | Là learner, tôi đăng ký/đăng nhập để dùng hệ thống | Auth page + API auth controller + iPhone 16 Simulator | `PASS-RUNTIME` cho login/Home; register/refresh/logout chưa full E2E |
| L-02 | Tôi tải CV và theo dõi trạng thái xử lý | `ProfileTab`, documents API, upload/polling flow | Có source; chưa E2E |
| L-03 | Tôi chọn Interview hoặc Presentation, số câu hỏi và thời lượng | `PracticeSetupSheet`, `PracticeConfig` + Practice screen trên simulator | `PASS-RUNTIME` ở mức hiển thị/setup; chưa full practice E2E |
| L-04 | Tôi luyện tập trong phòng camera và autosave câu trả lời | `PracticeCameraPage`, `saveAnswer`, media upload | `PARTIAL`: source/test boundary có; camera/microphone/recording chưa nghiệm thu |
| L-05 | Tôi hoàn tất buổi luyện và xem điểm/phản hồi | `PracticeResultPage`, evaluation API | Có source; AI text rubric có test |
| L-06 | Tôi xem lịch sử và trạng thái đánh giá | `HistoryTab`, practice history API | Có source; runtime history chưa full E2E |
| L-07 | Tôi xem việc làm, match CV và ứng tuyển | `OpportunitiesTab`, apply/match API + Jobs screen trên simulator | `PARTIAL`: màn hình thật; filter/search handler chưa hoàn thiện |
| L-08 | Tôi nhận thông báo và nhắn tin với recruiter | `NotificationsSheet`, `InboxTab`, messaging API + Inbox screen trên simulator | `PARTIAL`: hiển thị được hội thoại; send/notification E2E chưa full |
| L-09 | Tôi quản lý quyền hiển thị email/bio/CV, recruiter message và research consent | `ProfileTab`, settings API + Profile screen trên simulator | `PARTIAL`: UI hiển thị; lưu/đọc lại chưa full E2E |
| L-10 | Tôi xem bảng xếp hạng công khai | `HomeTab`, public leaderboard API | Có source; chưa E2E |

### Recruiter

| ID | User story | Bằng chứng hiện tại | Trạng thái trung thực |
|---|---|---|---|
| R-01 | Tôi đăng ký/đăng nhập với role recruiter | `RecruiterAuth`, auth API | `PASS-RUNTIME` |
| R-02 | Tôi tạo tổ chức và bài tuyển dụng bản nháp | recruiter API + `Opportunities.tsx` | Create draft có handler; chưa E2E |
| R-03 | Tôi publish/edit/close bài tuyển dụng | API có đủ endpoint | UI hiện có nhưng các nút chi tiết chưa được nối thật |
| R-04 | Tôi xem ứng viên theo bài và điểm CV/practice | `Talent`, applications API | Có source; chưa E2E |
| R-05 | Tôi mời ứng viên phỏng vấn | `TalentDrawer`, invite API | Có handler ở UI/API; chưa E2E |
| R-06 | Tôi nhắn tin, xem hội thoại và mark-read | `Inbox`, messaging/realtime API | Có source; chưa E2E |
| R-07 | Tôi chỉnh thông tin doanh nghiệp/thông báo/ngôn ngữ | `Settings.tsx` | UI có khung; save/tab đang chưa hoàn thiện |

### University Admin

| ID | User story | Bằng chứng hiện tại | Trạng thái trung thực |
|---|---|---|---|
| A-01 | Tôi đăng nhập để quản trị trường | `AdminAuth`, role guard API | `PASS-RUNTIME` |
| A-02 | Tôi xem tổng quan learner/session/evaluation/media | `Dashboard`, admin analytics API | `PASS-RUNTIME`; biểu đồ/trend có phần tĩnh |
| A-03 | Tôi tìm learner, xem leaderboard và mở drawer hồ sơ | `Learners`, public/admin leaderboard API | Có source; export/filter/full profile chưa nối đầy đủ |
| A-04 | Tôi theo dõi AI/dataset và export research/label queue | `Governance`, export API | `PASS-RUNTIME` ở màn hình; model vẫn `PENDING` |
| A-05 | Tôi quản lý settings và ngôn ngữ | `Settings`, i18n API | Toggle privacy có handler; save/import chưa nối |
| A-06 | Tôi duyệt trạng thái tổ chức recruiter | Admin API có endpoint organizations/status | Chưa thấy màn hình tương ứng trong nav Admin hiện tại |

## 4. Audit UI/UX hiện tại

### Điểm đã làm được

- Có design system dùng chung cho Admin và Recruiter; màu pastel rose/lavender, card, KPI, status chip và sidebar đồng nhất.
- Web auth layout responsive theo breakpoint; có logo, mô tả vai trò và form rõ ràng.
- Source đã có focus-visible outline, `cursor: pointer` cho phần tương tác chính và xử lý `prefers-reduced-motion`.
- Mobile có 4 khu vực chính Home, Practice, Jobs, Profile và Inbox; có empty/loading/error state ở nhiều màn hình.
- Flow practice có trạng thái processing/failed/succeeded và retry; đây là điểm tốt cho việc giải thích với giảng viên.

### Điểm chưa hoàn thiện hoặc có nguy cơ gây hiểu nhầm

| Mức | Vấn đề | Dẫn chứng |
|---|---|---|
| Resolved | Hạ tầng ban đầu chưa chạy; sau khi bật local services đã khắc phục | API readiness `200`; `database:true`, `redis:true`; E2E `4/4` pass |
| P1 | Learner Jobs có nút filter và search/chips nhưng handler rỗng/chưa có state lọc | `apps/learner/lib/views/learner/opportunities_tab.dart:26-51` |
| P1 | Recruiter opportunity detail có Edit/Publish/Close intent nhưng UI chưa gọi các API tương ứng | `apps/recruiter-web/src/ui/recruiter/Opportunities.tsx:9` và API `recruiter.controller.ts:43-59` |
| P1 | Recruiter search/filter và nút Message trong talent drawer chưa có xử lý thật | `apps/recruiter-web/src/ui/recruiter/Talent-TalentDrawer.tsx:9-11` |
| P1 | Admin dashboard “Xuất báo cáo”, “Xem tất cả”, filter/export learner và “Mở hồ sơ đầy đủ” chưa có handler | `apps/admin-web/src/ui/admin/ActivityTable-Dashboard.tsx:17`; `LearnerDrawer-Learners.tsx:10-12` |
| P1 | Admin Settings “Lưu thay đổi” và “Import” chỉ là UI, chưa lưu/import | `apps/admin-web/src/ui/admin/Settings.tsx:10` |
| P1 | Recruiter Settings dùng `Tabs value={0}` và nút lưu chưa có handler; dữ liệu doanh nghiệp là default `TechNova` | `apps/recruiter-web/src/ui/recruiter/Settings.tsx:8` |
| P1 | Dashboard Recruiter có KPI/pipeline hardcode hoặc tính giả từ số bài (`opps.length * 7`, `opps.length * 3`) | `apps/recruiter-web/src/ui/recruiter/Dashboard-OpportunityTable.tsx:9` |
| P1 | Admin chart/trend cũng có mảng điểm và phần trăm trend tĩnh | `apps/admin-web/src/ui/admin/ActivityTable-Dashboard.tsx:16-17` |
| P2 | Form web đang prefill demo account/password trong source local | `AdminAuth.tsx:10-11`, `RecruiterAuth.tsx:8` |

Các giá trị như `+12.5%`, `+8.2%`, `68%`, `44%`, `26%` hoặc KPI recruiter không được đưa vào báo cáo như số liệu thật; source cho thấy chúng là giá trị trình bày mẫu/tĩnh.

## 5. AI và mức độ hoàn thiện cần nói đúng

- Text evaluation có `rubric.v1`, breakdown có trọng số và evidence; worker test pass.
- Có seam/provider để thay local provider bằng learned model hoặc JSON HTTP provider.
- Media capture có consent, checksum và trạng thái phân tích.
- Local media analyzer được thiết kế fail-closed: kiểm tra tính hợp lệ/readiness, không tự sinh voice/vision metric.
- Governance UI ghi rõ `Voice / Vision model = PENDING`; vì vậy chưa được nói là hệ thống đã chấm giọng nói, ánh mắt hoặc phi ngôn ngữ bằng model production.

## 6. Kế hoạch kiểm tra một lượt đầy đủ sau khi mở được hạ tầng

1. **Baseline:** chạy PostgreSQL, Redis, MinIO; migrate/seed; kiểm tra health live/ready, Swagger và worker.
2. **Auth & phân quyền:** đăng nhập bằng ba demo account; kiểm tra learner không vào admin, recruiter không vào admin, refresh/logout/session expiry.
3. **Learner:** upload CV → xử lý document → generate question → chọn mode → camera → autosave → complete → evaluate → history/result → Jobs/match/apply → Inbox/notification → privacy/i18n.
4. **Recruiter:** register → organization → verification gate → create draft → edit → publish → close → applicants → rank/score evidence → shortlist/status → invite → messaging.
5. **Admin:** dashboard metrics từ DB → learner search/drawer → leaderboard → organization verification → governance export → settings/privacy/i18n → audit trail.
6. **UI/UX:** chụp màn hình mỗi trạng thái chính; test viewport 375, 768, 1024 và 1440; kiểm tra keyboard focus, loading, empty, error, retry, overflow bảng và độ tương phản.
7. **Đối soát:** mỗi user story phải có bằng chứng “source + API + UI + kết quả test”; story nào thiếu một vế sẽ ghi `Chưa nghiệm thu`, không ghi `Hoàn thành`.

## 7. Việc cần ưu tiên trước buổi báo cáo

**Đã hoàn tất để demo web:** PostgreSQL/Redis/MinIO, migrate + seed, API/worker và login web đã chạy; E2E API `4/4` pass.

**Bắt buộc để tránh bị hỏi ngược:** bỏ hoặc gắn nhãn “demo data” cho KPI/chart hardcode; nối các nút filter/search/export/save/import/publish/close/message; bổ sung màn hình organization verification cho Admin nếu vẫn xem đây là chức năng của hệ thống.

**Cách trình bày an toàn với giảng viên:** “Backend và hai web portal đã chạy local, API E2E pass. Learner app đã chạy trên iPhone 16 Simulator và đã kiểm tra các màn hình chính; camera/recording và một số thao tác UI vẫn chưa nghiệm thu đầy đủ. Model Voice/Vision production vẫn đang `PENDING`.”

## 8. Phụ lục ảnh UI

### Web

![Admin web dashboard runtime](ui-screenshots/web-admin-dashboard.png)

![Recruiter web dashboard runtime](ui-screenshots/web-recruiter-dashboard.png)

### App learner

![Learner home](ui-screenshots/app-home.png)

![Learner practice](ui-screenshots/app-practice.png)

![Learner jobs](ui-screenshots/app-jobs.png)

![Learner inbox](ui-screenshots/app-inbox.png)

![Learner profile](ui-screenshots/app-profile.png)
