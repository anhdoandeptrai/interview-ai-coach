# Mobile push notifications

The learner app supports Firebase Cloud Messaging for Android and iOS. Push is enabled only when Firebase client values are passed at build time and the Worker has the `FCM_SERVICE_ACCOUNT_JSON` secret. In-app notifications and five-second refresh continue to work without those values.

## Android build values

Create an Android app in Firebase with package name `com.example.interview_learner`, which is the current Android application ID in this repository. Copy `tool/env/production.example.json` to `tool/env/production.firebase.json` and fill in these Firebase client values in the copied file:

- `FIREBASE_API_KEY`
- `FIREBASE_APP_ID`
- `FIREBASE_MESSAGING_SENDER_ID`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_IOS_BUNDLE_ID` only if preparing an iOS build

The copied file is ignored by Git. Build the APK from `apps/learner` with `flutter build apk --release --dart-define-from-file=tool/env/production.firebase.json`. The Android app requests OS notification permission after sign-in, registers its FCM device token with the authenticated Worker API, refreshes that registration when Firebase rotates the token, and unregisters it on sign-out. The pinned Firebase Android packages support Android API 21 and newer.

## Worker sender credential

Enable the Firebase Cloud Messaging HTTP v1 API and store the Firebase service-account JSON as a Cloudflare Worker secret named `FCM_SERVICE_ACCOUNT_JSON`. Never put this private key in Dart defines, app assets, source control, or the APK. The Worker uses OAuth 2.0 to send generic message and application-status alerts; message contents are not included in lock-screen previews.

The D1 migration `0005_push_tokens.sql` creates the authenticated device-token registry. Apply pending D1 migrations to the production database before deploying a Worker version that uses push-token endpoints.

## iOS prerequisites

For iOS delivery, configure the APNs authentication key, Push Notifications capability, and Remote notifications background mode in the Apple/Firebase projects, then build with the iOS app's Firebase values. An Android APK does not require these iOS settings.

Without a Firebase client configuration and Worker service-account secret, the app continues to use live in-app refresh but cannot receive a notification while the OS has suspended or terminated it.
