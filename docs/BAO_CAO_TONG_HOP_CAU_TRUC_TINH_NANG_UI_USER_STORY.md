# Báo cáo tổng hợp cấu trúc tính năng, UI và User Story

## Interview AI Coach

**Ngày lập:** 15/09/2026  
**Phạm vi:** 02 web portal + 01 mobile app trong workspace hiện tại  
**Nguồn đối soát:** source code, API contracts, database schema/migrations, test/build và ảnh runtime trong `docs/ui-screenshots/`.

> Báo cáo này phản ánh đúng trạng thái hiện tại của workspace. “Có source” không đồng nghĩa với “đã nghiệm thu runtime”; các mục chưa đủ bằng chứng được đánh dấu rõ ở phần trạng thái.

## 1. Tóm tắt hệ thống

Interview AI Coach là nền tảng luyện phỏng vấn/thuyết trình có AI, kết nối ba nhóm người dùng:

| Sản phẩm | Người dùng chính | Mục tiêu |
|---|---|---|
| **Learner App** | Người học | Tải CV, tạo bộ câu hỏi, luyện Interview/Presentation, ghi hình, nhận đánh giá, tìm việc và trao đổi với recruiter |
| **Recruiter Web** | Nhà tuyển dụng | Tạo và quản lý cơ hội tuyển dụng, tìm ứng viên, xem tín hiệu từ CV/buổi luyện, mời phỏng vấn và nhắn tin |
| **University Admin Web** | Quản trị trường/hệ thống | Theo dõi người học, session, evaluation, AI/dataset, leaderboard, tổ chức recruiter, cài đặt và audit |

### Trạng thái tổng quan

| Nhóm | Đánh giá hiện tại |
|---|---|
| Backend/API | Đã có modular API NestJS, JWT/RBAC, Prisma/PostgreSQL, Redis/BullMQ, MinIO signed upload và Swagger/OpenAPI |
| Worker/AI | Đã có pipeline tạo câu hỏi, evaluation, telemetry và provider boundary; rubric text `rubric.v1` đã có test |
| Admin Web | Build/typecheck pass, đăng nhập và dashboard đọc dữ liệu local runtime; một số action/export/import/save chưa nối đầy đủ |
| Recruiter Web | Build/typecheck pass, đăng nhập và dashboard runtime; lifecycle/action chi tiết của opportunity, talent và settings còn tiếp tục hoàn thiện |
| Learner App | Flutter chạy được trên iPhone 16 Simulator, đã kiểm tra Home/Practice/Jobs/Inbox/Profile; camera/microphone/recording và full E2E mobile chưa nghiệm thu đầy đủ |
| AI voice/vision | Chưa phải production model; media analyzer local mới kiểm tra tính hợp lệ/readiness và fail-closed khi thiếu model |

## 2. Bản đồ kiến trúc tổng quan

![Bản đồ hệ thống hiện trạng](system-map-current.svg)

### Các lớp chính

```text
Learner App (Flutter) ───────┐
                             ├── API NestJS / REST / SSE ── PostgreSQL + Prisma
Recruiter Web (React/MUI) ───┤             │
                             │             ├── Redis + BullMQ Worker
University Admin Web ────────┘             ├── MinIO/S3 signed uploads
                                           └── AI Provider / Scoring / Media boundary
```

| Lớp | Thành phần/đường dẫn | Trách nhiệm |
|---|---|---|
| Client | `apps/learner` | Mobile learner app bằng Flutter/Material 3 |
| Client | `apps/recruiter-web` | Recruiter workspace bằng React/Vite/MUI |
| Client | `apps/admin-web` | University Admin workspace bằng React/Vite/MUI |
| API | `apps/api/src` | Auth, RBAC, profile, documents, practice, opportunities, messaging, analytics, i18n, audit |
| Async worker | `apps/worker/src` | PDF processing, question generation, evaluation, scoring và media analysis |
| Contracts | `packages/contracts` | TypeScript types và OpenAPI contract dùng chung |
| Design system | `packages/design-system`, `packages/mobile_ui` | Token màu, theme, component/state dùng chung cho web và mobile |
| AI service | `services/ai-model` | FastAPI boundary và trainer offline cho model tương lai |

## 3. Cấu trúc tính năng theo sản phẩm

### 3.1 Learner App — trải nghiệm người học

#### Luồng nghiệp vụ chính

```text
Đăng nhập
   ↓
Tải CV/PDF → Worker trích xuất nội dung → Tạo question set
   ↓
Chọn Interview hoặc Presentation + số câu + thời lượng
   ↓
Xin quyền camera/microphone → Camera practice room → Autosave answer
   ↓
Complete session → Evaluation/scoring → Result + history + feedback
   ↓
Jobs matching → Apply → Recruiter invitation/message → Inbox/notification
```

| Nhóm tính năng | Mô tả cấu trúc | Thành phần/source chính | Trạng thái |
|---|---|---|---|
| Auth & session | Login, register, refresh rotation, logout, secure session storage | `apps/learner/lib/viewmodels/learner_view_model.dart`, API auth | Đã có; full mobile E2E còn thiếu |
| Home | Confidence dashboard, chọn Interview camera/Presentation studio, momentum, public ranking | `learner_home_page.dart`, `HomeTab` | Đã quan sát runtime |
| CV/document | Chọn PDF, signed upload, polling trạng thái extraction | documents API, `uploadProfileCv` | Có source/UI; chưa full E2E |
| Practice setup | Chọn mode, question count, time budget | `PracticeSetupSheet`, `PracticeConfig` | Đã có UI/setup runtime |
| AI question generation | Tạo/publish question set từ CV context | question-set API, BullMQ worker | Backend/test có; runtime mobile chưa full E2E |
| Camera practice | Preview, microphone/camera consent, audio-enabled video, upload/checksum | `PracticeCameraPage`, media API | Đang hoàn thiện/nghiệm thu |
| Answer autosave | Lưu câu trả lời, revision conflict detection, idempotency replay | `saveAnswer`, practice service | Backend đã có test |
| Result/evaluation | Hoàn tất session, queue evaluation, điểm và feedback | `PracticeResultPage`, evaluation API | Backend/rubric có; mobile E2E còn thiếu |
| History | Recent sessions, score, feedback summary, evaluation status | `HistoryTab`, practice history API | Có source; runtime chưa full E2E |
| Jobs | Danh sách opportunity công khai, search/filter/chips, match score, apply | `OpportunitiesTab`, opportunities API | UI runtime có; handler filter/search còn thiếu |
| Inbox | Danh sách conversation và conversation route | `InboxTab`, messaging API/SSE | UI runtime có; send/notification E2E chưa đủ |
| Profile & privacy | Profile, CV visibility, email/bio visibility, recruiter-message consent, research consent | `ProfileTab`, `/me/settings` | UI có; save/readback cần nghiệm thu thêm |
| Public ranking | Leaderboard công khai được nhúng trong Home | `/leaderboard`, `HomeTab` | Có source; chưa full E2E |

### 3.2 Recruiter Web — workspace tuyển dụng

| Nhóm tính năng | Mô tả cấu trúc | Thành phần/source chính | Trạng thái |
|---|---|---|---|
| Recruiter auth | Register/login theo role recruiter, session refresh | `RecruiterAuth`, auth API | Đã runtime pass |
| Dashboard | KPI, pipeline, opportunity overview, recent messages | `Dashboard-OpportunityTable.tsx` | Đã runtime; một số KPI/pipeline còn hardcode/tính mẫu |
| Organization | Tạo organization, thành viên và trạng thái verification | recruiter API, organization model | API có; Admin verification UI chưa lộ trong nav |
| Opportunity draft | Tạo bài tuyển dụng, required/preferred/context weights, threshold | `Opportunities.tsx`, create opportunity API | Create draft có handler |
| Opportunity lifecycle | Edit, publish, close, audit khi đóng | recruiter controller/service | API có; UI action chưa nối đầy đủ |
| Talent discovery | Search public learner ranking, mở profile/CV summary privacy-filtered | `Talent-TalentDrawer.tsx`, leaderboard API | Có source/UI; search/filter/message còn thiếu handler |
| Applicant review | Xem ứng viên theo opportunity, CV compatibility, practice readiness, rank | recruiter applications API | Có source; chưa full E2E |
| Evidence review | Xem session gần nhất, score, feedback đã sanitize, media readiness | recruiter service/contracts | Có source; chưa full E2E |
| Invitation | Gửi interview invitation, learner nhận notification và quay lại Jobs | invite API, Talent drawer | API/UI intent có; chưa full E2E |
| Inbox & messaging | Conversation, mark-read, SSE realtime, nhắn trực tiếp | `Inbox.tsx`, messaging/realtime API | Có source/UI; chưa full E2E |
| Settings | Organization profile, notification, language | `Settings.tsx`, i18n | UI khung có; tab/save chưa hoàn thiện |

### 3.3 University Admin Web — vận hành và governance

| Nhóm tính năng | Mô tả cấu trúc | Thành phần/source chính | Trạng thái |
|---|---|---|---|
| Admin auth | Login, role guard `UNIVERSITY_ADMIN`, session | `AdminAuth.tsx`, auth API | Đã runtime pass |
| System dashboard | Learner active, completed sessions, evaluations, media, AI observability | `AdminPages.tsx`, admin analytics API | Đã runtime; trend/chart còn dữ liệu tĩnh ở một số vị trí |
| Learner explorer | Search learner, score average/best, confidence signal, profile drawer | `LearnerDrawer-Learners.tsx`, analytics API | Có source; filter/export/full profile chưa nối đủ |
| Leaderboard oversight | Xem ranking và tín hiệu tiến bộ | `Learners` với `leaderboard` | Có source |
| AI & Dataset governance | AI run count/failure/latency/cost, consented research export, media label queue | `Governance.tsx`, research/audit APIs | UI/runtime có; learned voice/vision model còn `PENDING` |
| Documents & generation | Signed PDF upload, extraction polling, generate question set | Admin API/question-set service | Backend có; UI action cần đối soát theo flow |
| Organization verification | Duyệt trạng thái organization recruiter trước khi publish | admin organization status API | API có; chưa thấy màn hình tương ứng trong nav hiện tại |
| Settings/privacy | Theme, notification, default duration, public visibility, recruiter message consent | `Settings.tsx`, `/me/settings` | Toggle có handler; save/import chưa nối đầy đủ |
| I18n catalog | Import Excel catalog `key`, `en`, `vi`, `ja`…, active catalog, English fallback | i18n API/module | Backend có; nút Import trên UI chưa hoàn thiện |
| Audit/report | Audit events, filtered learner evidence export CSV, research NDJSON | audit/admin analytics API | API có; một số nút export trên UI chưa có handler |

## 4. Các chức năng nền tảng dùng chung

| Năng lực nền tảng | Nội dung |
|---|---|
| Authentication | JWT access/refresh rotation, Argon2 password hash, logout/revoke |
| Authorization | Ba role: `LEARNER`, `RECRUITER`, `UNIVERSITY_ADMIN`; ownership checks và role guards server-side |
| Data/API | NestJS REST v1, DTO validation, Swagger/OpenAPI, shared contracts |
| Persistence | PostgreSQL + Prisma migrations cho profile, document, practice, evaluation, media, opportunity, application, messaging, notification, audit |
| Async processing | Redis + BullMQ; retry/backoff; trạng thái `UPLOADED → PROCESSING → READY/FAILED`, `GENERATING → READY/FAILED`, evaluation retry |
| File security | Pre-signed upload, bucket private, checksum SHA-256, session-scoped media metadata và retention flag |
| Realtime | Authenticated SSE `/api/v1/realtime/stream`; Redis pub/sub fan-out; client vẫn có polling fallback |
| AI safety | Schema validation, prompt/model/version telemetry, token/cost/latency, fail-closed khi provider/model không sẵn sàng |
| Scoring | `rubric.v1`: coverage 30%, specificity 25%, structure 20%, clarity 15%, concision 10%; lưu evidence thay vì score đen hộp |
| Privacy/consent | Public email/bio/CV độc lập; recruiter message consent; research opt-in riêng; raw media retention có cờ rõ ràng |
| Localization | Versioned translation catalogs, English fallback, hỗ trợ đồng bộ mobile/admin/recruiter |

## 5. Danh mục UI hiện có

### 5.1 UI coverage matrix

| Sản phẩm | Màn hình/tính năng | UI trong source | Ảnh runtime hiện có |
|---|---|---:|---:|
| Admin Web | Login | Có | Chưa lưu ảnh riêng trong bộ hiện tại |
| Admin Web | Dashboard / Tổng quan hệ thống | Có | Có |
| Admin Web | Learners / Leaderboard | Có | Chưa lưu ảnh riêng |
| Admin Web | AI & Dataset / Governance | Có | Chưa lưu ảnh riêng |
| Admin Web | Settings / i18n | Có | Chưa lưu ảnh riêng |
| Recruiter Web | Login | Có | Chưa lưu ảnh riêng trong bộ hiện tại |
| Recruiter Web | Dashboard / Tổng quan tuyển dụng | Có | Có |
| Recruiter Web | Opportunities | Có | Chưa lưu ảnh riêng |
| Recruiter Web | Talent / Talent drawer | Có | Chưa lưu ảnh riêng |
| Recruiter Web | Inbox | Có | Chưa lưu ảnh riêng |
| Recruiter Web | Settings | Có | Chưa lưu ảnh riêng |
| Learner App | Home / confidence dashboard | Có | Có |
| Learner App | Practice / upload & generated practice | Có | Có |
| Learner App | Jobs / opportunities & applications | Có | Có |
| Learner App | Inbox | Có | Có |
| Learner App | Profile & preferences | Có | Có |

### 5.2 Ảnh UI web

#### University Admin Web — Dashboard

![Admin web dashboard](ui-screenshots/web-admin-dashboard.png)

Dashboard thể hiện nhóm KPI vận hành, biểu đồ hoạt động luyện tập và mức sẵn sàng phân tích media. Các số liệu hiển thị trong ảnh là dữ liệu/demo runtime tại thời điểm chụp, không nên dùng như số liệu vận hành chính thức nếu chưa nối toàn bộ aggregation thật.

#### Recruiter Web — Dashboard

![Recruiter web dashboard](ui-screenshots/web-recruiter-dashboard.png)

Dashboard recruiter thể hiện KPI bài đăng, ứng viên, shortlist, tin nhắn chưa đọc, hiệu quả pipeline và tin nhắn gần đây. Một số KPI/pipeline trong phiên audit vẫn là dữ liệu trình bày mẫu hoặc tính suy diễn từ số opportunity.

### 5.3 Ảnh UI learner app

#### Home — confidence dashboard, practice entry và public ranking

![Learner app home](ui-screenshots/app-home.png)

#### Practice — upload CV, question generation và camera practice entry

![Learner app practice](ui-screenshots/app-practice.png)

#### Jobs — job matching, search/filter và applications

![Learner app jobs](ui-screenshots/app-jobs.png)

#### Inbox — conversation list

![Learner app inbox](ui-screenshots/app-inbox.png)

#### Profile — profile, practice target, language và public profile settings

![Learner app profile](ui-screenshots/app-profile.png)

> **Ghi chú về ảnh:** bộ ảnh hiện tại đã phủ toàn bộ 5 khu vực chính của learner app và dashboard của hai web portal. Các màn hình phụ của Admin/Recruiter đã được xác nhận từ source nhưng chưa có ảnh runtime riêng trong workspace; khi cần hồ sơ nghiệm thu hoàn chỉnh, cần chụp bổ sung từng trang và các trạng thái loading/empty/error/success.

## 6. User Story và trạng thái thực hiện

### Quy ước trạng thái

- **Đã làm / đã có bằng chứng:** source + API/test hoặc runtime đã được kiểm tra.
- **Đang hoàn thiện:** đã có UI/API hoặc flow chính nhưng còn action, E2E hoặc nghiệm thu runtime.
- **Chưa nghiệm thu:** có thiết kế/source hoặc endpoint nhưng chưa đủ bằng chứng để kết luận đã hoàn thành.
- **Chưa có UI tương ứng:** API/domain đã có nhưng chưa thấy màn hình trong navigation hiện tại.

### 6.1 Learner stories

| ID | User story | Trạng thái | Việc còn lại |
|---|---|---|---|
| L-01 | Là learner, tôi muốn đăng ký/đăng nhập để sử dụng hệ thống. | Đang hoàn thiện | Login/Home đã runtime; register/refresh/logout cần full mobile E2E |
| L-02 | Là learner, tôi muốn tải CV và theo dõi trạng thái xử lý. | Đang hoàn thiện | UI/API có; cần test end-to-end upload → extraction → ready/failed |
| L-03 | Là learner, tôi muốn chọn Interview hoặc Presentation, số câu hỏi và thời lượng. | Đã có UI/setup | Cần nghiệm thu tiếp trong full flow |
| L-04 | Là learner, tôi muốn luyện tập trong phòng camera, bật mic/camera có consent và autosave câu trả lời. | Đang hoàn thiện | Cấp quyền, recording và upload thật trên simulator/device; kiểm tra retry |
| L-05 | Là learner, tôi muốn hoàn tất buổi luyện và xem điểm/phản hồi có giải thích. | Đang hoàn thiện | Backend rubric/evaluation đã có; cần full mobile result E2E |
| L-06 | Là learner, tôi muốn xem lịch sử các buổi luyện và trạng thái đánh giá. | Chưa nghiệm thu | Runtime history và empty/loading/error cần kiểm tra |
| L-07 | Là learner, tôi muốn xem việc làm phù hợp, match CV và ứng tuyển. | Đang hoàn thiện | Nối handler search/filter/chips; bổ sung apply E2E |
| L-08 | Là learner, tôi muốn nhận thông báo và nhắn tin với recruiter. | Đang hoàn thiện | Send message, notification và realtime/polling E2E |
| L-09 | Là learner, tôi muốn quản lý quyền hiển thị email/bio/CV, recruiter message và research consent. | Đang hoàn thiện | Kiểm tra PATCH/readback, privacy boundary và UI feedback |
| L-10 | Là learner, tôi muốn xem bảng xếp hạng công khai. | Chưa nghiệm thu | Bổ sung API/UI E2E và kiểm tra privacy-filtered profile |

### 6.2 Recruiter stories

| ID | User story | Trạng thái | Việc còn lại |
|---|---|---|---|
| R-01 | Là recruiter, tôi muốn đăng ký/đăng nhập đúng role recruiter. | Đã làm / runtime pass | Bổ sung kiểm thử role boundary đầy đủ |
| R-02 | Là recruiter, tôi muốn tạo organization và bài tuyển dụng bản nháp. | Đang hoàn thiện | Create draft có handler; cần E2E và UX validation |
| R-03 | Là recruiter, tôi muốn edit, publish và close bài tuyển dụng. | Đang hoàn thiện | Nối các nút UI với API edit/publish/close; hiển thị audit/status |
| R-04 | Là recruiter, tôi muốn xem danh sách ứng viên kèm CV compatibility và practice readiness. | Chưa nghiệm thu | Bổ sung E2E dữ liệu thật, sort/rank và empty state |
| R-05 | Là recruiter, tôi muốn mời ứng viên phỏng vấn. | Đang hoàn thiện | Kiểm tra invitation API → notification → Jobs của learner |
| R-06 | Là recruiter, tôi muốn nhắn tin, xem hội thoại và mark-read. | Đang hoàn thiện | Hoàn thiện send/message action và E2E realtime |
| R-07 | Là recruiter, tôi muốn chỉnh thông tin doanh nghiệp, thông báo và ngôn ngữ. | Đang hoàn thiện | Nối Tabs state, form save và API persistence |
| R-08 | Là recruiter, tôi muốn publish chỉ khi organization đã được University Admin verify. | Đã có policy backend | Bổ sung màn hình/flow verification phía Admin và E2E gate |

### 6.3 University Admin stories

| ID | User story | Trạng thái | Việc còn lại |
|---|---|---|---|
| A-01 | Là University Admin, tôi muốn đăng nhập và chỉ truy cập được khu vực quản trị. | Đã làm / runtime pass | Tiếp tục kiểm tra negative RBAC cases |
| A-02 | Tôi muốn xem tổng quan learner, session, evaluation, media và AI observability. | Đã làm / runtime pass | Thay trend/chart/KPI tĩnh bằng aggregation thật hoặc gắn nhãn demo |
| A-03 | Tôi muốn tìm learner, xem leaderboard và mở hồ sơ. | Đang hoàn thiện | Nối filter/export/full profile drawer action |
| A-04 | Tôi muốn theo dõi AI/dataset, consent và export research/label queue. | Đã có UI/API | Hoàn thiện export/label flow; learned model vẫn pending |
| A-05 | Tôi muốn quản lý settings, privacy và translation catalog. | Đang hoàn thiện | Nối Save changes và Import Excel; kiểm tra persistence |
| A-06 | Tôi muốn duyệt trạng thái organization recruiter. | Chưa có UI tương ứng | Tạo màn hình trong Admin navigation và nối status action |
| A-07 | Tôi muốn xuất learner evidence và audit events để báo cáo. | Đang hoàn thiện | Nối nút export trong dashboard/learner UI, kiểm tra file CSV/NDJSON |

## 7. Những phần đã hoàn thành có thể trình bày

1. Nền tảng workspace monorepo và design system dùng chung cho hai web và mobile.
2. API foundation: health/readiness, JWT auth, refresh rotation, validation, Swagger/OpenAPI và role boundary.
3. PostgreSQL/Prisma schema và migration cho các domain chính.
4. Worker BullMQ cho document extraction, question generation, evaluation và media boundary.
5. Practice state machine, answer autosave có revision conflict và idempotency.
6. Scoring baseline `rubric.v1` có breakdown trọng số, evidence và test.
7. Admin Web và Recruiter Web build/typecheck pass; login và dashboard runtime đã quan sát.
8. Learner App chạy trên iPhone 16 Simulator; Home, Practice, Jobs, Inbox, Profile đã có UI runtime.
9. Opportunity/application/messaging/realtime/invitation contracts và backend flow đã được xây dựng ở mức vertical slice.
10. Privacy consent, public profile controls, research opt-in, checksum và raw-media retention flag đã được mô hình hóa.
11. i18n catalog versioning và English fallback đã có ở backend/client foundation.

## 8. Những phần đang tiếp tục hoàn thiện

### Ưu tiên P1 — cần hoàn thiện trước khi gọi là “done”

| Ưu tiên | Hạng mục | Kết quả cần đạt |
|---|---|---|
| P1 | Learner Jobs filter/search/chips | Có state, query, kết quả lọc và empty state thật |
| P1 | Mobile camera/mic/recording | Chạy được permission → record → upload → analyze trên simulator/device |
| P1 | Recruiter opportunity lifecycle | Edit/publish/close gọi API, hiển thị trạng thái và audit |
| P1 | Recruiter talent/applicant actions | Search/filter, drawer profile, message/invite hoạt động thật |
| P1 | Admin learner/report actions | Filter, export, full profile và “Xem tất cả” hoạt động thật |
| P1 | Admin/Recruiter settings | Save, tabs, import i18n và readback thành công |
| P1 | Dashboard metrics | Lấy từ API aggregation; loại bỏ hoặc gắn nhãn mọi hardcode/demo data |
| P1 | Organization verification UI | Admin duyệt/reject; Recruiter publish bị chặn đúng policy |

### P2 — chất lượng và production readiness

- Full E2E giữa ba client và API/worker.
- Chụp bổ sung toàn bộ màn hình phụ và trạng thái loading/empty/error/success.
- Accessibility, keyboard focus, responsive breakpoint và contrast review.
- Observability/load/security gates cho production.
- Human-labelled dataset, bias checks, model registry và approval trước khi bật learned voice/vision model.

## 9. Bằng chứng kiểm thử và build hiện tại

| Hạng mục | Kết quả audit |
|---|---|
| Admin Web build | PASS |
| Recruiter Web build | PASS |
| Workspace typecheck | PASS cho API, worker, recruiter-web, admin-web |
| Worker tests | PASS 11/11 |
| Learner Flutter tests | PASS 4/4 |
| `flutter analyze` | PASS |
| API readiness | HTTP 200; database và Redis ready |
| API E2E | PASS 4/4 suites: auth, health, recruiter, practice |
| Worker runtime | Đang lắng nghe queue `interview-jobs` trong phiên audit |
| Admin UI | PASS-RUNTIME login/dashboard |
| Recruiter UI | PASS-RUNTIME login/dashboard |
| Learner App | PASS-RUNTIME partial trên iPhone 16 Simulator |

## 10. Kết luận đề xuất khi trình bày

Có thể trình bày hệ thống theo cách sau:

> “Interview AI Coach hiện đã có kiến trúc và vertical slice cho 2 web portal và 1 learner app. Backend/API, worker, database, auth/RBAC, practice/evaluation, opportunity/application, messaging và governance đã được xây dựng; hai web portal đã build/login/runtime, mobile app đã chạy qua các màn hình chính. Giai đoạn hiện tại tập trung hoàn thiện các action UI còn thiếu, full E2E camera/recording và thay dữ liệu dashboard mẫu bằng aggregation thật. Text scoring baseline đã có; voice/vision learned model chưa bật production và đang ở trạng thái pending.”

Không nên tuyên bố “đã hoàn thiện toàn bộ” cho đến khi các mục P1 và full mobile E2E trong bảng trên được nghiệm thu.

## 11. Tài liệu liên quan

- [Báo cáo audit hiện trạng](BAO_CAO_AUDIT_HE_THONG_HIEN_TAI.md)
- [Kế hoạch kiểm tra và sơ đồ chức năng UI](PLAN_KIEM_TRA_VA_SO_DO_CHUC_NANG_UI.md)
- [Sơ đồ chức năng UI hiện tại](so-do-chuc-nang-ui-hien-tai.svg)
- [Bản đồ hệ thống hiện trạng](system-map-current.svg)
- [README workspace](../README.md)
