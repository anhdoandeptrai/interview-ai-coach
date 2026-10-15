# Plan kiểm tra hệ thống + sơ đồ chức năng/UI

**Mục tiêu:** kiểm tra một lượt hệ thống Interview AI Coach theo đúng hiện trạng, có bằng chứng cho từng user story và chuẩn bị luồng demo web/app cho giảng viên.

**Tài liệu hiện trạng chi tiết:** [BAO_CAO_AUDIT_HE_THONG_HIEN_TAI.md](BAO_CAO_AUDIT_HE_THONG_HIEN_TAI.md)  
**Sơ đồ chức năng + UI:** [so-do-chuc-nang-ui-hien-tai.svg](so-do-chuc-nang-ui-hien-tai.svg)

## 1. Quy ước đánh giá

| Nhãn | Ý nghĩa |
|---|---|
| `PASS-RUNTIME` | Đã thao tác trên UI/API chạy thật và thấy kết quả đúng |
| `PASS-STATIC` | Source/build/test tĩnh pass nhưng chưa có bằng chứng E2E |
| `PARTIAL` | Có màn hình/endpoint nhưng luồng hoặc thao tác chưa nối đủ |
| `BLOCKED` | Không thể kiểm tra vì thiếu hạ tầng/thiết bị/quyền |
| `DEMO-DATA` | Giá trị trình bày mẫu/hardcode; không được báo cáo như số liệu thật |

## 2. Chuẩn bị môi trường

- [x] PostgreSQL, Redis, MinIO, Mailpit chạy local.
- [x] Prisma generate, migrate deploy và seed thành công.
- [x] API health live/ready trả `200`; readiness có `database:true`, `redis:true`.
- [x] Worker lắng nghe queue `interview-jobs`.
- [x] Admin web và Recruiter web build thành công.
- [x] Admin và Recruiter login thành công bằng tài khoản seed.
- [x] Learner app chạy runtime: đã chạy trên iPhone 16 Simulator; đã chụp Home/Practice/Jobs/Inbox/Profile.
- [ ] Learner camera/microphone và recording E2E: chưa nghiệm thu đầy đủ trên simulator.

## 3. Ma trận kiểm tra theo vai trò

### Learner app

| Bước | Luồng | Kiểm tra | Bằng chứng cần chụp | Kết quả hiện tại |
|---|---|---|---|---|
| L1 | Auth | Register/login/logout/refresh | Login, lỗi validation, Home | `PASS-RUNTIME` login/Home; register/logout/refresh chưa full E2E |
| L2 | CV | Upload PDF → extraction → READY/FAILED | Profile, progress, CV status | `PASS-STATIC`, E2E chưa chạy |
| L3 | Practice setup | Chọn Interview/Presentation, số câu, thời lượng | Setup screen | `PASS-RUNTIME` hiển thị/setup; chưa full E2E |
| L4 | Practice room | Camera consent, record, autosave, next question | Camera, permission, answer saved | `PARTIAL`: có source/test boundary; camera/recording chưa nghiệm thu |
| L5 | Evaluation | Complete → queue → score/feedback/retry | Processing, success, failed/retry | Rubric worker `PASS-STATIC` |
| L6 | Jobs | Search/filter/detail/match/apply | Jobs list/detail/result/status | `PARTIAL`: filter/search handler rỗng |
| L7 | Communication | Notification, Inbox, conversation, send | Badge, list, thread, message | `PARTIAL`: Inbox hiển thị trên simulator; send/notification E2E chưa full |
| L8 | Privacy | Toggle email/bio/CV/message/research consent | Profile settings before/after | `PARTIAL`: Profile UI hiển thị; lưu/đọc lại chưa full E2E |

### Recruiter web

| Bước | Luồng | Kiểm tra | Bằng chứng cần chụp | Kết quả hiện tại |
|---|---|---|---|---|
| R1 | Auth | Login/register đúng role | Recruiter dashboard | `PASS-RUNTIME` |
| R2 | Organization | Create organization, verification gate | Org status | API có; UI Admin verification chưa thấy |
| R3 | Opportunity | Create draft → edit → publish → close | Form, status chip, confirmation | `PARTIAL`: create có; edit/publish/close UI chưa nối |
| R4 | Talent | Select job → applicant table → drawer | CV match, readiness, practice score | `PASS-RUNTIME` cho màn hình có dữ liệu |
| R5 | Decision | Shortlist/reject/status | Status transition + toast | API có; UI cần kiểm tra/nối |
| R6 | Invite/message | Invite interview, inbox, send message | Notification + conversation | Source có; E2E chưa chạy |
| R7 | Settings | Save company, notification, language | Saved state after reload | `PARTIAL`: save/tab chưa đủ |

### University Admin web

| Bước | Luồng | Kiểm tra | Bằng chứng cần chụp | Kết quả hiện tại |
|---|---|---|---|---|
| A1 | Auth | Login đúng `UNIVERSITY_ADMIN` | Dashboard | `PASS-RUNTIME` |
| A2 | Overview | KPI/graph/AI readiness lấy từ DB | Dashboard + API response | `PASS-RUNTIME`, graph/trend có phần hardcode |
| A3 | Learner explorer | Search, filter, export, drawer | Table/filter/drawer | `PARTIAL`: filter/export/full profile chưa nối đủ |
| A4 | Leaderboard | Rank, score, public profile | Ranking table/profile | `PASS-RUNTIME` ở màn hình table |
| A5 | Governance | Research export, label queue, model state | Governance screen/download | `PARTIAL`; Voice/Vision `PENDING` |
| A6 | Verification | Approve/reject recruiter organization | Organization status | API có; chưa thấy màn hình nav tương ứng |
| A7 | Settings | Profile, language, privacy, import | Before/after reload | `PARTIAL`: toggle có; save/import chưa nối |

## 4. Checklist UI/UX cho mỗi màn hình

- [ ] Desktop 1440px: layout, sidebar, table/card không vỡ.
- [ ] Tablet 768–1024px: grid chuyển cột hợp lý.
- [ ] Mobile 375px: không overflow ngang, CTA vẫn nhìn thấy.
- [ ] Loading, empty, error, retry đều có trạng thái rõ.
- [ ] Nút có handler và phản hồi sau click; không để nút “trang trí”.
- [ ] Focus keyboard nhìn thấy; label/tooltip có ý nghĩa.
- [ ] Màu chữ đạt tương phản tối thiểu; status không chỉ dùng màu.
- [ ] Không dùng số hardcode như số liệu thật; gắn `Demo data` nếu chưa lấy từ DB.
- [ ] Camera/microphone chỉ kiểm tra trên thiết bị được cấp quyền; không suy diễn kết quả media.

## 5. Kịch bản demo đề xuất cho giảng viên

1. Mở Admin: login → Dashboard → Learners → Leaderboard → AI & Dataset.
2. Mở Recruiter: login → Dashboard → Bài tuyển dụng → Tìm nhân tài → Hộp thư.
3. Giải thích Learner bằng sơ đồ/source nếu chưa có thiết bị: Home → Practice → Camera → Result → Jobs → Inbox/Profile.
4. Nói rõ hai lớp AI: text rubric đã có test; voice/vision production chưa phát hành và media local chỉ kiểm tra readiness.
5. Khi trình chiếu số liệu: chỉ đọc số đang lấy từ DB trên màn hình; không đọc trend/pipeline hardcode.

## 6. Tiêu chí kết thúc kiểm tra

Chỉ đánh dấu một user story là hoàn thành khi có đủ: **màn hình đúng + API trả đúng + dữ liệu được lưu/đọc lại + trạng thái lỗi/loading + ảnh chụp bằng chứng**. Nếu thiếu một điều kiện, giữ nhãn `PARTIAL`, `PASS-STATIC` hoặc `BLOCKED`.

## 7. Ưu tiên sau audit

1. Nối các thao tác còn thiếu: Jobs filter/search; Recruiter edit/publish/close/search/message; Admin export/filter/full profile/save/import/organization verification.
2. Thay KPI/chart hardcode bằng API hoặc gắn nhãn demo rõ ràng.
3. Cấp quyền camera/microphone và chạy đủ learner practice flow trên iPhone 16 Simulator hoặc thiết bị thật.
4. Chạy lại E2E API + worker flow, lưu log health và ảnh vào bộ hồ sơ báo cáo.

## 8. Ảnh UI đã thu thập

Ảnh runtime được lưu trong `docs/ui-screenshots/`:

- Web: `web-admin-dashboard.png`, `web-recruiter-dashboard.png`.
- App: `app-home.png`, `app-practice.png`, `app-jobs.png`, `app-inbox.png`, `app-profile.png`.

Các ảnh là bằng chứng giao diện đã quan sát; không dùng để suy diễn rằng mọi nút trong màn hình đã có handler hoàn chỉnh.
