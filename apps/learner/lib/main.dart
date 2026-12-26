import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import 'core/api/api_client.dart'; 
import 'core/i18n/app_localizations.dart';
import 'core/notifications/push_notification_service.dart';
import 'core/storage/token_store.dart';
import 'views/auth/auth_gate.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await PushNotificationService.instance.initialize();
  runApp(const InterviewApp());
}

class InterviewApp extends StatefulWidget {
  const InterviewApp({super.key});

  @override
  State<InterviewApp> createState() => _InterviewAppState();
}

class _InterviewAppState extends State<InterviewApp> {
  late final ApiClient _api;
  static const _store = TokenStore();
  Locale _locale = const Locale('vi');

  @override
  void initState() {
    super.initState();
    _api = ApiClient();
    _restoreLocale();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'UEF Coach AI',
      debugShowCheckedModeBanner: false,
      locale: _locale,
      supportedLocales: const [
        Locale('vi'),
        Locale('en'),
      ],
      localizationsDelegates: [
        AppLocalizationsDelegate(_api),
        ...GlobalMaterialLocalizations.delegates
      ],
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      // Stitch's mobile references are light mode; keep new installs on that
      // surface even when the device itself is configured for dark mode.
      themeMode: ThemeMode.light,
      home: AuthGate(
          api: _api, store: const TokenStore(), onLocaleChanged: setLocale),
    );
  }

  Future<void> _restoreLocale() async {
    final saved = await _store.readLocale();
    if (saved != null && const ['vi', 'en'].contains(saved) && mounted) {
      setState(() => _locale = Locale(saved));
    }
  }

  void setLocale(Locale locale) {
    setState(() => _locale = locale);
    _store.writeLocale(locale.languageCode);
  }

  @override
  void dispose() {
    _api.dispose();
    super.dispose();
  }
}
