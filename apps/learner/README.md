# Interview Learner

Flutter learner client for Interview AI Coach.

## Run locally

The API must be running on port `3000`.

```bash
flutter pub get
flutter run -d chrome --dart-define-from-file=tool/env/local.json
```

For an Android emulator, the same command works: Android maps the configured
`localhost` API URL to `10.0.2.2` automatically. For a physical device, pass
the host machine's LAN address explicitly:

```bash
flutter run -d <device> \
  --dart-define=API_BASE_URL=http://<host-lan-ip>:3000/api/v1
```

For this workspace, the Mac LAN address is currently `192.168.1.98`, so the
ready-to-use configuration is:

```bash
flutter run -d ios --dart-define=API_BASE_URL=http://127.0.0.1:3000/api/v1
flutter run -d <android-device> --dart-define=API_BASE_URL=http://192.168.1.98:3000/api/v1
```

Or use the checked-in environment files:

```bash
flutter run -d ios --dart-define-from-file=tool/env/ios-simulator.json
flutter run -d <android-device> --dart-define-from-file=tool/env/android-device.json
```

For a production build, copy `tool/env/production.example.json` to a local
file, replace the domain, and pass it to Flutter. Production must use the
public HTTPS API; never ship a LAN IP or `localhost` in a release build.

Both devices must be able to reach the Mac. For Android physical devices,
keep the phone and Mac on the same Wi-Fi and allow incoming connections for
Node when macOS Firewall asks. Do not use `localhost` for a physical Android
device; it points to the phone itself.

## MVVM structure

- `lib/core`: API client and secure session storage.
- `lib/viewmodels`: authentication and learner workflow state/actions.
- `lib/views`: auth and learner screens; widgets render state and delegate actions to viewmodels.
- `lib/main.dart`: dependency composition and app theme only.
