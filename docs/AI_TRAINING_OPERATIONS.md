# AI tự train: quy trình chạy thật

## Mục tiêu

Hệ thống không tự học trực tiếp từ dữ liệu người dùng chưa kiểm duyệt. Mỗi model phải đi qua quy trình:

```text
Consent riêng → export pseudonymized → human labeling → validate
→ train candidate → group split theo learner → đánh giá → review
→ publish artifact → model service → worker canary/shadow
```

Điều này bảo vệ sinh viên khỏi việc điểm số thay đổi do dữ liệu lỗi hoặc bias chưa được kiểm soát.

## 1. Thu thập dữ liệu có consent

Admin dùng chức năng `Export consented dataset`. API chỉ export learner có `researchDataConsent=true`, loại bỏ raw object key và dùng `learnerRef` băm SHA-256.

Để huấn luyện voice/vision thật, cần thêm consent riêng cho việc giữ raw audio/video lâu hơn thời gian chấm điểm. Không upload raw media lên GitHub hoặc đưa vào file dataset công khai.

## 2. Gán nhãn

### Nhãn câu trả lời

Mỗi câu trả lời nên được ít nhất hai người chấm độc lập theo rubric 0–100. File NDJSON sau gán nhãn:

```json
{"type":"answer_label","datasetVersion":"research-labeled.v1","exampleId":"session:question","learnerRef":"anon-123","response":"...","score":82,"raterId":"rater-01"}
```

Nếu có hai điểm, giữ cả hai điểm trong file gốc và tạo `score` bằng trung bình sau khi kiểm tra độ lệch giữa các rater.

### Nhãn voice/vision

Không gán nhãn “cảm xúc” chung chung. Dùng tiêu chí quan sát được:

```json
{"type":"media_label","datasetVersion":"media-labeled.v1","exampleId":"capture-123","learnerRef":"anon-123","modality":"VIDEO","features":{"file_size_mb":2.4,"video_duration_seconds":42,"video_fps":30,"has_mp4_container":1,"has_wave_container":0},"labels":{"speakingRateWpm":128,"pauseRatio":0.18,"fillerRate":0.06,"eyeContactRatio":0.72,"headPoseStability":0.81,"expressionRange":0.48},"raterId":"rater-01"}
```

Các label phải được quy định trong guideline có ví dụ minh họa. `speakingRateWpm` nằm trong 0–240; các label còn lại nằm trong 0–1.

### Xuất queue capture thật và ghép nhãn từ hai rater

Admin gọi `GET /api/v1/admin/analytics/ai-dataset/media-label-queue`. API chỉ đưa vào queue capture đã `ANALYZED`, `retainRawMedia=true`, session đã hoàn tất và learner có `researchDataConsent=true`. Mỗi dòng có signed URL sống 15 phút; không commit queue hoặc signed URL vào Git.

Trước khi chấm, dùng model service để trích xuất feature kỹ thuật từ signed URL. Đây là feature extraction, không phải nhãn và không tạo điểm:

```bash
node scripts/ai/enrich-media-label-queue.mjs \
  --input=media-label-queue.ndjson \
  --output=media-label-queue-with-features.ndjson \
  --url=https://your-private-model-service \
  --api-key="$MODEL_SERVICE_API_KEY"
```

Không nhập nhãn trực tiếp vào dataset production. Mỗi rater điền một CSV theo template [media-rater-labels.csv](../data/templates/media-rater-labels.csv) sau khi xem capture thật đã consent. File queue phải có `manifest` và các dòng `media_label_task` chứa `exampleId`, `learnerRef`, `modality` và `features`; không đưa URL hoặc raw media vào file kết quả.

Ghép tối thiểu hai file rater bằng:

```bash
node scripts/ai/merge-media-rater-labels.mjs \
  --tasks=media-label-queue-with-features.ndjson \
  --raters=rater-a.csv,rater-b.csv \
  --output=media-labeled.ndjson
node scripts/ai/validate-labeled-dataset.mjs \
  --input=media-labeled.ndjson --min-answers=0 --min-media=30
```

Công cụ sẽ chặn capture thiếu rater, trùng `exampleId:raterId`, sai range, hoặc không nằm trong queue. Nó không tạo giá trị nhãn mặc định.

## 3. Kiểm tra dataset

```bash
node scripts/ai/validate-labeled-dataset.mjs \
  --input=research-labeled.ndjson \
  --min-answers=20 \
  --min-media=30
```

Script kiểm tra manifest, duplicate example, kiểu label, range và thống kê số learner group. Không dùng cùng một learner vào train và validation.

RAVDESS không chạy qua media trainer này: file của RAVDESS có `audio_label` với nhãn cảm xúc diễn xuất. Đây là dữ liệu pretraining nghiên cứu riêng, không phải nhãn `media_label` cho tốc độ nói, khoảng dừng, filler, ánh mắt, độ ổn định đầu và biểu cảm trong phỏng vấn.

## 4. Train candidate

Content model:

```bash
python services/ai-model/train_content.py \
  --input=research-labeled.ndjson \
  --output=models/content.joblib
```

Media model:

```bash
python services/ai-model/train_media.py \
  --input=media-labeled.ndjson \
  --output=models/media.joblib
```

Trainer media chỉ đọc `media_label`, bắt buộc đủ sáu target, `learnerRef`, `exampleId`, `raterId` và feature số hợp lệ. Các rater của cùng một example được gộp trước khi train. Validation được tách theo learner group để tránh rò rỉ cùng một người sang cả train và validation. Artifact mặc định ở trạng thái `CANDIDATE`. Chỉ dùng `--publish` sau khi đã xem MAE theo từng target, kiểm tra subgroup và xác nhận tối thiểu 80% example có ít nhất hai rater:

```bash
python services/ai-model/train_content.py --input=research-labeled.ndjson --output=models/content.joblib --publish
python services/ai-model/train_media.py --input=media-labeled.ndjson --output=models/media.joblib --publish
```

Mặc định publish bị chặn nếu chưa có tối thiểu 30 example duy nhất, 5 learner group, 2 rater, coverage hai rater dưới 80%, disagreement trung bình giữa rater vượt 0.25 hoặc normalized MAE vượt 0.2. Có thể tăng các ngưỡng, không nên hạ để “đẩy” model lên production.

## 5. Chạy model service

```bash
docker build -t interview-ai-model services/ai-model
docker run --rm -p 8000:8000 \
  -e MODEL_SERVICE_API_KEY='change-me' \
  -v "$PWD/models:/models:ro" \
  interview-ai-model
```

Kiểm tra:

```bash
curl http://localhost:8000/health
```

Worker kết nối qua contract hiện có:

```env
AI_PROVIDER=json-http
AI_API_URL=https://your-private-model-service/ai
AI_API_KEY=...
AI_MODEL=interview-coach-learned-v1
MEDIA_ANALYZER=json-http
MEDIA_AI_TIMEOUT_MS=120000
```

Worker gửi signed URL hết hạn 15 phút cho media service; không gửi object key hoặc JWT của learner. Nếu model artifact không ở trạng thái `PUBLISHED`, media service trả `INSUFFICIENT_DATA`, không tạo điểm giả.

## 6. Điều kiện để đưa vào production

- Content: tối thiểu 20 answer labels từ ít nhất 5 learner group; nên đạt 100+ examples và hai rater.
- Voice/vision: tối thiểu 30 media labels chỉ là ngưỡng kỹ thuật; nên có 300–1.000 capture cân bằng theo thiết bị, ánh sáng, giới tính và ngôn ngữ.
- Model phải thắng hoặc ít nhất không làm giảm đáng kể rubric baseline.
- Chạy shadow mode trước, so sánh learned score với `rubric.v1`.
- Có `modelVersion`, `datasetVersion`, `featureSetVersion`, MAE/RMSE và rollback artifact.
- Không dùng raw media cho mục đích khác với consent ban đầu.

## Trạng thái hiện tại

- `models/media.joblib` chưa tồn tại trong repository; API/model service vì vậy trả `INSUFFICIENT_DATA` với `modelStatus=PENDING`.
- Dataset hiện có không đáp ứng yêu cầu voice/vision production: RAVDESS là `audio_label` cảm xúc diễn xuất; PSCR-Plus là rubric public-speaking rất nhỏ, không có feature media sáu target.
- Không được tạo `media.joblib` từ dữ liệu tổng hợp, nhãn giả hoặc RAVDESS. Chỉ chuyển sang `PUBLISHED` sau khi có media thật đã consent, được ít nhất hai rater gán nhãn và đạt release gate.
- `/health` của model service hiện trả trạng thái release chi tiết cho `content`, `media` và RAVDESS để phân biệt service đang sống với model production đã sẵn sàng.

## Trạng thái nền tảng đã hoàn thiện

- Đã có model service contract chạy được bằng Docker.
- Đã có trainer content và media dùng artifact thật; trainer media có group split, kiểm tra schema/range/rater và publish gate.
- Đã nối worker để gửi signed media URL đến model service.
- Production free hiện vẫn giữ local provider/rubric làm mặc định cho an toàn. Chỉ bật model service sau khi có dataset đã gán nhãn và artifact `PUBLISHED`.
