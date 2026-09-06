import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import 'core/api/api_client.dart';
import 'core/i18n/app_localizations.dart';
import 'core/storage/token_store.dart';
import 'views/auth/auth_gate.dart';

void main() => runApp(const InterviewApp());

class InterviewApp extends StatefulWidget {
  const InterviewApp({super.key});

  @override
  State<InterviewApp> createState() => _InterviewAppState();
}

class _InterviewAppState extends State<InterviewApp> {
  late final ApiClient _api;
  static const _store = TokenStore();
  Locale? _locale;

  @override
  void initState() {
    super.initState();
    _api = ApiClient();
    _restoreLocale();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Interview AI Coach',
      debugShowCheckedModeBanner: false,
      locale: _locale,
      supportedLocales: const [
        Locale('en'),
        Locale('vi'),
        Locale('ja'),
        Locale('ko'),
        Locale('zh')
      ],
      localizationsDelegates: [
        AppLocalizationsDelegate(_api),
        ...GlobalMaterialLocalizations.delegates
      ],
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: ThemeMode.system,
      home: AuthGate(
          api: _api, store: const TokenStore(), onLocaleChanged: setLocale),
    );
  }

  Future<void> _restoreLocale() async {
    final locale = await _store.readLocale();
    if (mounted && locale != null) setState(() => _locale = Locale(locale));
  }

  void setLocale(Locale locale) {
    _store.writeLocale(locale.languageCode);
    setState(() => _locale = locale);
  }

  @override
  void dispose() {
    _api.dispose();
    super.dispose();
  }
}
