# Báo cáo tổng hợp hệ thống Interview AI Coach

## Phạm vi và kết luận hiện tại

**Ngày báo cáo:** 15/09/2026  
**Phạm vi:** 02 web portal và 01 mobile app.

Interview AI Coach là hệ thống hỗ trợ người học luyện phỏng vấn/thuyết trình bằng AI, kết nối learner với recruiter và cung cấp khu vực vận hành cho University Admin.

Kết luận hiện tại: backend/API, worker, database, auth/RBAC, practice/evaluation, opportunity/application, messaging và governance đã được xây dựng ở mức vertical slice. Hai web portal đã build, đăng nhập và chạy dashboard runtime. Learner app đã chạy trên iPhone 16 Simulator và đã kiểm tra các khu vực Home, Practice, Jobs, Inbox, Profile. Các action UI chi tiết, full E2E camera/recording, dashboard aggregation thật và learned voice/vision model vẫn đang tiếp tục hoàn thiện.

## 1. Cấu trúc tổng quan

| Sản phẩm | Người dùng | Chức năng trọng tâm |
|---|---|---|
| Learner App | Người học | Tải CV, tạo câu hỏi, luyện Interview/Presentation, camera practice, xem đánh giá, tìm việc, ứng tuyển và nhắn tin |
| Recruiter Web | Nhà tuyển dụng | Quản lý organization/opportunity, tìm nhân tài, xem ứng viên, xếp hạng, mời phỏng vấn và trao đổi |
| University Admin Web | Quản trị trường/hệ thống | Theo dõi learner/session/evaluation, leaderboard, AI/dataset, verification, settings và audit |

```text
Learner App ─────────────┐
Recruiter Web ───────────┼── API NestJS / REST / SSE ── PostgreSQL + Prisma
University Admin Web ────┘                 ├── Redis + BullMQ Worker
                                          ├── MinIO/S3 signed upload
                                          └── AI / Scoring / Media boundary
```

### 1.1 Công nghệ sử dụng

| Công nghệ | Vai trò trong hệ thống |
|---|---|
| Flutter, Dart và Material 3 | Xây dựng Learner App; dùng package `mobile_ui` cho theme, navigation, score, progress, loading, empty và error state. |
| React 18, TypeScript, Vite | Xây dựng hai web portal Admin và Recruiter. |
| MUI, Emotion và design tokens | Cung cấp giao diện dùng chung cho sidebar, page header, KPI card, status chip và responsive state. |
| NestJS, Express, REST và Swagger | API chính, validation request, tài liệu OpenAPI và các endpoint nghiệp vụ. |
| JWT, Argon2 và RBAC | Đăng nhập, refresh rotation, bảo vệ session và phân quyền `LEARNER`, `RECRUITER`, `UNIVERSITY_ADMIN`. |
| PostgreSQL 16 và Prisma | Lưu dữ liệu tài khoản, hồ sơ, CV, session, câu trả lời, đánh giá, opportunity, application, message và audit. |
| Redis và BullMQ | Queue, retry/backoff, realtime fan-out và xử lý nền. |
| MinIO/S3 signed URL | Upload CV, audio/video capture và lưu trữ có kiểm soát. |
| `pdfjs-dist`, Zod và các provider contract | Trích xuất tài liệu, kiểm tra schema câu hỏi/điểm/media và tạo ranh giới thay thế AI provider. |
| FastAPI `services/ai-model` | Cổng dịch vụ cho learned model tương lai; hiện production vẫn dùng provider an toàn `local-v1`/`rubric.v1`. |
| Jest, Supertest, Flutter Test, TypeScript Check và OpenAPI Check | Kiểm thử API/worker/mobile, kiểm tra type, build và tính nhất quán contract. |

### 1.2 Cấu trúc và luồng xử lý

1. Client gọi API qua REST; web inbox dùng SSE, mobile dùng polling REST làm phương án tiết kiệm pin.
2. API thực hiện xác thực JWT, RBAC, ownership/privacy check và ghi dữ liệu nghiệp vụ vào PostgreSQL qua Prisma.
3. Tác vụ nặng như extraction, question generation, evaluation và media analysis được đưa vào Redis/BullMQ để worker xử lý nền, có retry và trạng thái rõ ràng.
4. File được upload qua signed URL tới MinIO/S3; API chỉ lưu metadata, checksum, consent version và trạng thái phân tích.
5. AI/scoring/media chạy sau các contract `ScoringProvider` và `MediaAnalysisProvider`; kết quả được kiểm tra schema, lưu evidence và không tự tạo điểm khi thiếu dữ liệu hợp lệ.
6. Admin dùng dữ liệu tổng hợp, audit và export để theo dõi; Recruiter chỉ xem dữ liệu talent theo privacy-filtered profile; Learner chỉ xem dữ liệu thuộc tài khoản và quyền công khai.

## 2. Tính năng chính theo sản phẩm

### 2.1 Learner App

| Nhóm | Nội dung cần báo cáo | Trạng thái |
|---|---|---|
| Tài khoản và hồ sơ | Đăng nhập, session bảo mật, profile, CV/PDF, cài đặt quyền riêng tư | Đã có UI/API; cần bổ sung E2E/readback |
| Luyện tập | Chọn Interview hoặc Presentation, số câu hỏi, ngôn ngữ, thời lượng | Đã có UI/setup runtime |
| Camera practice | Consent camera/microphone, preview, ghi hình, upload, checksum, autosave | Đang hoàn thiện và nghiệm thu |
| AI và kết quả | Tạo câu hỏi, hoàn tất session, chấm điểm rubric, feedback, lịch sử | Backend/test có; mobile E2E còn thiếu |
| Việc làm | Job matching, search/filter, CV score, apply, theo dõi application | UI có; handler filter/search và E2E còn thiếu |
| Giao tiếp | Inbox, conversation route, notification, recruiter invitation | UI/API có; send/realtime E2E còn thiếu |
| Ranking | Public leaderboard và profile được lọc theo quyền hiển thị | Có source; cần nghiệm thu thêm |

### 2.2 Recruiter Web

| Nhóm | Nội dung cần báo cáo | Trạng thái |
|---|---|---|
| Tài khoản và organization | Recruiter auth, tạo organization, verification status | Auth runtime pass; verification UI Admin chưa có trong navigation |
| Opportunity | Tạo draft, required/preferred/context weights, threshold, edit/publish/close | API có; action UI lifecycle chưa nối đủ |
| Talent và applicant | Tìm learner, xem CV summary, compatibility score, practice readiness, rank | Source có; search/filter/full E2E còn thiếu |
| Interview invitation | Mời ứng viên và tạo notification cho learner | API/UI intent có; chưa full E2E |
| Inbox | Conversation, mark-read, nhắn tin trực tiếp, SSE realtime | Có source/UI; chưa full E2E |
| Settings | Organization profile, notification, language | UI khung có; tab/save chưa hoàn thiện |

### 2.3 University Admin Web

| Nhóm | Nội dung cần báo cáo | Trạng thái |
|---|---|---|
| Dashboard | Learner, session, evaluation, media và AI observability | Runtime pass; một số KPI/trend còn tĩnh |
| Learner và leaderboard | Search, score average/best, confidence signal, profile drawer, ranking | Source có; filter/export/full profile chưa nối đủ |
| AI và dataset | Consent, research export, label queue, AI run/failure/latency/cost | UI/API có; learned voice/vision model đang pending |
| Organization verification | Duyệt/reject organization recruiter trước khi publish | API có; chưa có màn hình tương ứng trong nav hiện tại |
| Settings và i18n | Theme, privacy, notification, duration, import Excel catalog | Backend có; Save/Import UI chưa hoàn thiện |
| Audit và report | Audit events, learner evidence CSV, research NDJSON | API có; một số nút export chưa có handler |

## 3. User Story theo trạng thái

### 3.1 Learner App

#### Đã làm hoặc đã có bằng chứng runtime/test

| ID | User Story |
|---|---|
| L-US-01 | Người dùng có thể đăng nhập với vai trò learner và sử dụng session bảo mật có kiểm soát quyền truy cập. |
| L-US-02 | Người dùng có thể mở các khu vực chính của ứng dụng gồm Home, Practice, Jobs, Inbox và Profile. |
| L-US-03 | Người dùng có thể chọn Interview hoặc Presentation và cấu hình số câu hỏi, ngôn ngữ và thời lượng luyện tập. |
| L-US-04 | Người dùng có thể tạo session luyện tập và lưu câu trả lời theo cơ chế revision conflict detection và idempotency. |
| L-US-05 | Người dùng có thể nhận kết quả chấm text theo rubric `rubric.v1`, gồm breakdown và feedback. |

#### Đang tiếp tục hoàn thiện

| ID | User Story | Phần còn lại |
|---|---|---|
| L-US-06 | Người dùng có thể tải CV và theo dõi đầy đủ trạng thái upload, extraction, ready hoặc failed. | Hoàn thiện mobile E2E và UI feedback |
| L-US-07 | Người dùng có thể cấp quyền camera/microphone, xem preview, ghi hình và upload capture trong phòng luyện tập. | Permission, recording, upload và retry E2E |
| L-US-08 | Người dùng có thể hoàn tất session và xem kết quả đánh giá trên mobile. | Full result/evaluation flow trên simulator/device |
| L-US-09 | Người dùng có thể tìm kiếm và lọc việc làm theo từ khóa, nhóm ngành và điều kiện. | Nối state/query cho search, filter và chips |
| L-US-10 | Người dùng có thể ứng tuyển và theo dõi trạng thái application với dữ liệu thật. | Apply E2E và readback |
| L-US-11 | Người dùng có thể nhận lời mời phỏng vấn, notification và nhắn tin với recruiter. | Send message, notification và realtime/polling E2E |
| L-US-12 | Người dùng có thể nhận điểm đánh giá voice/vision từ learned model production. | Dataset, validation, model registry và approval còn pending |

### 3.2 Recruiter Web

#### Đã làm hoặc đã có bằng chứng runtime/test

| ID | User Story |
|---|---|
| R-US-01 | Người dùng với vai trò Recruiter có thể đăng nhập và truy cập Recruiter Workspace. |
| R-US-02 | Người dùng với vai trò Recruiter có thể xem dashboard tuyển dụng và tạo opportunity ở trạng thái draft. |
| R-US-03 | Người dùng với vai trò Recruiter có thể xem dữ liệu talent/applicant theo privacy-filtered profile và practice evidence. |

#### Đang tiếp tục hoàn thiện

| ID | User Story | Phần còn lại |
|---|---|---|
| R-US-04 | Người dùng với vai trò Recruiter có thể chỉnh sửa, publish và close opportunity từ giao diện. | Nối các action UI với API và audit/status |
| R-US-05 | Người dùng với vai trò Recruiter có thể search/filter talent, mở profile drawer và xem compatibility score. | Hoàn thiện handlers và E2E |
| R-US-06 | Người dùng với vai trò Recruiter có thể nhắn tin, đánh dấu đã đọc và mời ứng viên phỏng vấn. | Message, invite, notification và realtime E2E |
| R-US-07 | Người dùng với vai trò Recruiter có thể lưu organization profile, notification và language settings. | Tabs state, save và persistence |

### 3.3 University Admin Web

#### Đã làm hoặc đã có bằng chứng runtime/test

| ID | User Story |
|---|---|
| A-US-01 | Người dùng với vai trò University Admin có thể đăng nhập và truy cập khu vực quản trị trường/hệ thống. |
| A-US-02 | Người dùng với vai trò University Admin có thể xem dashboard vận hành learner, session, evaluation, media và AI observability runtime. |

#### Đang tiếp tục hoàn thiện

| ID | User Story | Phần còn lại |
|---|---|---|
| A-US-03 | Người dùng với vai trò University Admin có thể tìm kiếm learner, lọc dữ liệu, export evidence và mở full profile. | Nối filter, export và full profile actions |
| A-US-04 | Người dùng với vai trò University Admin có thể lưu settings và import translation catalog từ Excel. | Nối UI với API và kiểm tra readback |
| A-US-05 | Người dùng với vai trò University Admin có thể duyệt hoặc từ chối organization của Recruiter trước khi publish. | Bổ sung màn hình verification vào navigation |
| A-US-06 | Người dùng với vai trò University Admin có thể xem AI run, failure, latency, cost, dataset và audit events. | Hoàn thiện handler cho các nút export và các trạng thái runtime |
| A-US-07 | Người dùng với vai trò University Admin có thể quản lý dữ liệu phục vụ learned voice/vision model production. | Human-labelled dataset, validation, model registry và approval còn pending |

## 4. Hình ảnh UI theo từng role

Ảnh web được chụp nguyên khung giao diện hiện tại, gồm sidebar, thanh tiêu đề và vùng nội dung đang hiển thị. Ảnh mobile giữ nguyên toàn bộ khung màn hình thiết bị.

### 4.1 Learner App

#### Các khu vực chính

![Learner App Home](ui-screenshots/app-home.png)

<!-- PAGEBREAK -->

![Learner App Practice](ui-screenshots/app-practice.png)

<!-- PAGEBREAK -->

![Learner App Jobs](ui-screenshots/app-jobs.png)

<!-- PAGEBREAK -->

![Learner App Inbox](ui-screenshots/app-inbox.png)

<!-- PAGEBREAK -->

![Learner App Profile](ui-screenshots/app-profile.png)

#### Interview và Presentation camera practice

![Interview setup full screen](ui-screenshots/app-interview-setup-full.png)

<!-- PAGEBREAK -->

![Presentation setup full screen](ui-screenshots/app-presentation-setup-full.png)

<!-- PAGEBREAK -->

![Presentation camera practice full screen](ui-screenshots/app-presentation-camera-full.png)

### 4.2 Recruiter Web

![Recruiter Web Dashboard](ui-screenshots/web-recruiter-dashboard-full.png)

<!-- PAGEBREAK -->

![Recruiter Web Opportunities](ui-screenshots/web-recruiter-opportunities-full.png)

<!-- PAGEBREAK -->

![Recruiter Web Talent](ui-screenshots/web-recruiter-talent-full.png)

<!-- PAGEBREAK -->

![Recruiter Web Inbox](ui-screenshots/web-recruiter-inbox-full.png)

<!-- PAGEBREAK -->

![Recruiter Web Settings](ui-screenshots/web-recruiter-settings-full.png)

### 4.3 University Admin Web

![University Admin Web Dashboard](ui-screenshots/web-admin-dashboard-full.png)

<!-- PAGEBREAK -->

![University Admin Web Learners](ui-screenshots/web-admin-learners-full.png)

<!-- PAGEBREAK -->

![University Admin Web Ranking](ui-screenshots/web-admin-ranking-full.png)

<!-- PAGEBREAK -->

![University Admin Web AI and Dataset](ui-screenshots/web-admin-ai-dataset-full.png)

<!-- PAGEBREAK -->

![University Admin Web Settings](ui-screenshots/web-admin-settings-full.png)

## 5. Những phần đã hoàn thành

- API foundation, database schema/migrations, auth/RBAC và shared contracts.
- Worker xử lý document, question generation, evaluation và media boundary.
- Practice state machine, autosave, retry và rubric scoring baseline.
- Opportunity/application, recruiter review, messaging, realtime và invitation ở mức vertical slice.
- Admin Web và Recruiter Web build/typecheck pass; login/dashboard runtime đã kiểm tra.
- Learner App chạy được trên iPhone 16 Simulator với các màn hình chính và luồng setup practice.

## 6. Những phần cần tiếp tục hoàn thiện

| Ưu tiên | Hạng mục |
|---|---|
| P1 | Full E2E camera/microphone/recording và result flow trên mobile |
| P1 | Nối search/filter/apply Jobs và action lifecycle opportunity |
| P1 | Nối talent/applicant/message/invite action của Recruiter |
| P1 | Nối filter/export/full profile/settings/import của Admin |
| P1 | Thay KPI/chart hardcode bằng aggregation API hoặc gắn nhãn demo |
| P1 | Bổ sung UI organization verification cho University Admin |
| P2 | Accessibility, responsive, error/loading/empty state và production observability |
| P2 | Human-labelled dataset và learned voice/vision model production |

## 7. Định hướng mở rộng

- Hoàn thiện full E2E camera/microphone/recording, media upload, evaluation và result flow trên mobile.
- Kết nối learned voice/vision model sau khi có dataset đã gắn nhãn, validation đạt ngưỡng và quy trình approval.
- Hoàn thiện các action UI còn thiếu: job filter/apply, opportunity lifecycle, talent search/filter, invite/message, Admin filter/export/settings/import.
- Bổ sung notification center, audit trail chi tiết, observability production, error/loading/empty state và accessibility/responsive QA.
- Mở rộng multi-tenant organization, thêm provider AI qua contract hiện có và xây dựng dashboard aggregation từ dữ liệu thật thay cho KPI/trend tĩnh.

## 8. Kết luận

Hệ thống đã có đầy đủ nền tảng và các vertical slice chính cho 2 web portal và 1 mobile app. Có thể trình bày sản phẩm là “đã xây dựng được phiên bản chức năng nền tảng và đang hoàn thiện để nghiệm thu end-to-end”. Chưa nên gọi là hoàn thiện toàn bộ cho đến khi các mục P1, full camera/recording E2E và learned voice/vision model được kiểm tra, kết nối và phê duyệt.
