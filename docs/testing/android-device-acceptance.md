# Android device acceptance

- Run date: 2026-10-18 (Asia/Ho_Chi_Minh)
- Device: Android 16, API 36, model `2511FPC34G`, serial `6XT45L79AYGM7DTG`
- Command: `cd apps/learner && flutter test integration_test -d 6XT45L79AYGM7DTG`
- Result: 2 integration tests passed (native device flow and sign-in flow).

## Native device flow

- Scanned PDF OCR recognized `Dana Le` from the image-only fixture in `apps/learner/integration_test/fixtures/scanned_cv.pdf`.
- OCR made zero API requests (`scanned_pdf_ocr=ready; network_requests=0`).
- Camera preview initialized (`camera=ready`) and the coaching pipeline analyzed 20 frames (`realtime_frames=20`).
- Microphone permission/plugin readiness passed (`microphone=ready`).
- The test saved a typed answer and completed the practice flow.
- No spoken transcript was produced in this run (`voice=false`), so native speech-to-text remains unverified and `MOB-SPEECH-01` stays `BLOCKED`.

## Sign-in flow

- The Android integration runner submitted the challenge proof to the isolated HTTP mock.
- The mock returned the expected invalid-credentials response and the UI displayed it.

This acceptance run covers Android only, as requested. It does not call a production API or a real Gemini provider.
