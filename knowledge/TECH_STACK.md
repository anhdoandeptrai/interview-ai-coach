# Công nghệ và phiên bản

Các version range dưới đây đọc từ manifest. Dùng lockfile dự án để xác định phiên bản thực tế của các môi trường còn lại.

`package-lock.json`, `pnpm-lock.yaml`

### `package.json`

Tên package `interview-ai-coach`. Phiên bản `0.1.0`.

- `@playwright/test` `^1.64.1` (devDependencies)

### `apps/admin-web/package.json`

Tên package `@interview/admin-web`. Phiên bản `0.1.0`.

- `@emotion/react` `^11.14.0` (dependencies)
- `@emotion/styled` `^11.14.0` (dependencies)
- `@interview/contracts` `workspace:*` (dependencies)
- `@interview/design-system` `workspace:*` (dependencies)
- `@interview/i18n` `workspace:*` (dependencies)
- `@mui/icons-material` `^6.4.0` (dependencies)
- `@mui/material` `^6.4.0` (dependencies)
- `@tanstack/react-query` `^5.66.0` (dependencies)
- `react` `^18.3.1` (dependencies)
- `react-dom` `^18.3.1` (dependencies)
- `xlsx` `^0.18.5` (dependencies)
- `@testing-library/dom` `^10.4.2` (devDependencies)
- `@testing-library/jest-dom` `^7.0.1` (devDependencies)
- `@testing-library/react` `^16.3.3` (devDependencies)
- `@testing-library/user-event` `^14.6.8` (devDependencies)
- `@types/react` `^18.3.18` (devDependencies)
- `@types/react-dom` `^18.3.5` (devDependencies)
- `@vitejs/plugin-react` `^4.3.4` (devDependencies)
- `jsdom` `^30.1.3` (devDependencies)
- `typescript` `^5.7.3` (devDependencies)
- `vite` `^6.1.0` (devDependencies)
- `vitest` `^4.1.12` (devDependencies)

### `apps/api/package.json`

Tên package `@interview/api`. Phiên bản `0.1.0`.

- `@aws-sdk/client-s3` `^3.750.0` (dependencies)
- `@aws-sdk/s3-request-presigner` `^3.750.0` (dependencies)
- `@interview/ai-provider` `workspace:*` (dependencies)
- `@nestjs/common` `^11.0.0` (dependencies)
- `@nestjs/config` `^4.0.0` (dependencies)
- `@nestjs/core` `^11.0.0` (dependencies)
- `@nestjs/jwt` `^11.0.0` (dependencies)
- `@nestjs/platform-express` `^11.0.0` (dependencies)
- `@nestjs/swagger` `^11.0.0` (dependencies)
- `@prisma/client` `^6.15.0` (dependencies)
- `argon2` `^0.41.1` (dependencies)
- `bullmq` `^5.58.0` (dependencies)
- `class-transformer` `^0.5.1` (dependencies)
- `class-validator` `^0.14.1` (dependencies)
- `dotenv` `^16.4.7` (dependencies)
- `ioredis` `^5.6.1` (dependencies)
- `reflect-metadata` `^0.2.2` (dependencies)
- `rxjs` `^7.8.2` (dependencies)
- `@nestjs/cli` `^11.0.0` (devDependencies)
- `@nestjs/testing` `^11.0.0` (devDependencies)
- `@types/express` `^5.0.1` (devDependencies)
- `@types/jest` `^29.5.14` (devDependencies)
- `@types/node` `^22.0.0` (devDependencies)
- `@types/supertest` `^6.0.2` (devDependencies)
- `@typescript-eslint/eslint-plugin` `^8.24.0` (devDependencies)
- `@typescript-eslint/parser` `^8.24.0` (devDependencies)
- `eslint` `^9.22.0` (devDependencies)
- `jest` `^29.7.0` (devDependencies)
- `prisma` `^6.15.0` (devDependencies)
- `supertest` `^7.1.0` (devDependencies)
- `ts-jest` `^29.2.5` (devDependencies)
- `ts-node` `^10.9.2` (devDependencies)
- `tsx` `^4.19.4` (devDependencies)
- `typescript` `^5.7.3` (devDependencies)

### `apps/mobile-edge-api/package.json`

Tên package `@interview/mobile-edge-api`. Phiên bản `0.1.0`.

- `@interview/i18n` `workspace:*` (dependencies)
- `hono` `^4.10.3` (dependencies)
- `@cloudflare/vitest-plugin` `^1.4.4` (devDependencies)
- `@cloudflare/workers-types` `^5.20261011.1` (devDependencies)
- `typescript` `^5.7.3` (devDependencies)
- `vitest` `^4.1.12` (devDependencies)
- `wrangler` `^4.42.0` (devDependencies)

### `apps/recruiter-web/package.json`

Tên package `@interview/recruiter-web`. Phiên bản `0.1.0`.

- `@emotion/react` `^11.14.0` (dependencies)
- `@emotion/styled` `^11.14.0` (dependencies)
- `@interview/contracts` `workspace:*` (dependencies)
- `@interview/design-system` `workspace:*` (dependencies)
- `@interview/i18n` `workspace:*` (dependencies)
- `@mui/icons-material` `^6.4.0` (dependencies)
- `@mui/material` `^6.4.0` (dependencies)
- `react` `^18.3.1` (dependencies)
- `react-dom` `^18.3.1` (dependencies)
- `@testing-library/dom` `^10.4.2` (devDependencies)
- `@testing-library/jest-dom` `^7.0.1` (devDependencies)
- `@testing-library/react` `^16.3.3` (devDependencies)
- `@testing-library/user-event` `^14.6.8` (devDependencies)
- `@types/react` `^18.3.18` (devDependencies)
- `@types/react-dom` `^18.3.5` (devDependencies)
- `@vitejs/plugin-react` `^4.3.4` (devDependencies)
- `jsdom` `^30.1.3` (devDependencies)
- `typescript` `^5.7.3` (devDependencies)
- `vite` `^6.1.0` (devDependencies)
- `vitest` `^4.1.12` (devDependencies)

### `apps/worker/package.json`

Tên package `@interview/worker`. Phiên bản `0.1.0`.

- `@aws-sdk/client-s3` `^3.750.0` (dependencies)
- `@aws-sdk/s3-request-presigner` `^3.1127.0` (dependencies)
- `@interview/ai-provider` `workspace:*` (dependencies)
- `@prisma/client` `^6.15.0` (dependencies)
- `bullmq` `^5.58.0` (dependencies)
- `dotenv` `^16.4.7` (dependencies)
- `ioredis` `^5.6.1` (dependencies)
- `pdfjs-dist` `^5.4.54` (dependencies)
- `zod` `^3.24.2` (dependencies)
- `@types/node` `^22.0.0` (devDependencies)
- `tsx` `^4.19.4` (devDependencies)
- `typescript` `^5.7.3` (devDependencies)

### `packages/ai-provider/package.json`

Tên package `@interview/ai-provider`. Phiên bản `0.1.0`.

- `@types/node` `^22.0.0` (devDependencies)
- `typescript` `^5.7.3` (devDependencies)

### `packages/contracts/package.json`

Tên package `@interview/contracts`. Phiên bản `0.1.0`.

### `packages/design-system/package.json`

Tên package `@interview/design-system`. Phiên bản `0.1.0`.

- `@emotion/react` `^11.14.0` (dependencies)
- `@emotion/styled` `^11.14.0` (dependencies)
- `@mui/material` `^6.4.0` (dependencies)
- `@types/react` `^18.3.18` (devDependencies)
- `@types/react-dom` `^18.3.5` (devDependencies)
- `react` `^18.3.1` (peerDependencies)

### `packages/i18n/package.json`

Tên package `@interview/i18n`. Phiên bản `0.1.0`.

### `apps/learner/pubspec.yaml`

Package `interview_learner`. Phiên bản `0.1.0+1`.

- `sdk` `>=3.5.0 <4.0.0` (environment)
- `camera` `^0.11.2+1` (dependencies)
- `crypto` `^3.0.7` (dependencies)
- `cryptography` `^2.9.0` (dependencies)
- `file_picker` `^8.1.7` (dependencies)
- `firebase_core` `3.12.1` (dependencies)
- `firebase_messaging` `15.2.4` (dependencies)
- `flutter` `sdk` (dependencies)
- `flutter_localizations` `sdk` (dependencies)
- `flutter_pdf_text` `^0.9.0` (dependencies)
- `flutter_secure_storage` `^9.2.4` (dependencies)
- `google_mlkit_face_detection` `^0.13.1` (dependencies)
- `google_mlkit_text_recognition` `^0.15.1` (dependencies)
- `http` `^1.3.0` (dependencies)
- `interview_mobile_ui` `path` (dependencies)
- `path_provider` `^2.1.5` (dependencies)
- `pdfx` `2.9.2` (dependencies)
- `speech_to_text` `^7.4.0` (dependencies)
- `tflite_flutter` `^0.12.1` (dependencies)
- `web_socket_channel` `^3.0.3` (dependencies)
- `flutter_lints` `^5.0.0` (dev_dependencies)
- `flutter_test` `sdk` (dev_dependencies)
- `integration_test` `sdk` (dev_dependencies)
- `flutter_pdf_text` `path` (dependency_overrides)

### `services/ai-model/requirements.txt`

- `fastapi==0.115.6`
- `numpy==2.2.2`
- `scikit-learn==1.6.1`
- `joblib==1.4.2`
- `python-multipart==0.0.20`
- `librosa==0.10.2.post1`
- `soundfile==0.13.1`
- `opencv-python-headless==4.11.0.86`
