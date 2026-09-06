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

## 3. Kiểm tra dataset

```bash
node scripts/ai/validate-labeled-dataset.mjs \
  --input=research-labeled.ndjson \
  --min-answers=20 \
  --min-media=30
```

Script kiểm tra manifest, duplicate example, kiểu label, range và thống kê số learner group. Không dùng cùng một learner vào train và validation.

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

Artifact mặc định ở trạng thái `CANDIDATE`. Chỉ dùng `--publish` sau khi đã xem MAE/RMSE, kiểm tra subgroup và xác nhận hai rater không lệch quá lớn:

```bash
python services/ai-model/train_content.py --input=research-labeled.ndjson --output=models/content.joblib --publish
python services/ai-model/train_media.py --input=media-labeled.ndjson --output=models/media.joblib --publish
```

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

## Trạng thái sau thay đổi

- Đã có model service contract chạy được bằng Docker.
- Đã có trainer content và media dùng artifact thật.
- Đã nối worker để gửi signed media URL đến model service.
- Production free hiện vẫn giữ local provider/rubric làm mặc định cho an toàn. Chỉ bật model service sau khi có dataset đã gán nhãn và artifact `PUBLISHED`.
