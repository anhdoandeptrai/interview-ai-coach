# Interview Learner

Flutter learner client for Interview AI Coach.

## Run the learner app

Flutter uses the deployed Cloudflare Worker API by default, including debug
builds. The checked-in iOS simulator and Android device configurations also
point to that Worker:

```bash
flutter pub get
flutter run -d chrome
flutter run -d ios --dart-define-from-file=tool/env/ios-simulator.json
flutter run -d <android-device> --dart-define-from-file=tool/env/android-device.json
```

To use a local NestJS API on port `3000` instead, override the API URL. Use
`127.0.0.1` on the iOS simulator, `10.0.2.2` on the Android emulator, or the
computer's LAN IP on a physical device:

```bash
flutter run -d ios --dart-define=API_BASE_URL=http://127.0.0.1:3000/api/v1
flutter run -d <android-emulator> --dart-define=API_BASE_URL=http://10.0.2.2:3000/api/v1
flutter run -d <android-device> --dart-define=API_BASE_URL=http://<host-lan-ip>:3000/api/v1
```

`tool/env/local.json` remains available for local backend development. Never
ship a LAN IP or `localhost` in a release build.

## MVVM structure

- `lib/core`: API client and secure session storage.
- `lib/viewmodels`: authentication and learner workflow state/actions.
- `lib/views`: auth and learner screens; widgets render state and delegate actions to viewmodels.
- `lib/main.dart`: dependency composition and app theme only.
