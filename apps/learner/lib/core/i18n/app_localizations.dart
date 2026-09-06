import 'package:flutter/material.dart';

import '../api/api_client.dart';

class AppLocalizations {
  const AppLocalizations(this.locale, this.entries);
  final Locale locale;
  final Map<String, String> entries;

  String t(String key, [Map<String, Object> values = const {}]) {
    var value = entries[key] ?? key;
    values.forEach((name, replacement) => value = value.replaceAll('{$name}', '$replacement'));
    return value;
  }

  static AppLocalizations of(BuildContext context) => Localizations.of<AppLocalizations>(context, AppLocalizations)!;
}

extension AppLocalizationContext on BuildContext {
  String tr(String key, [Map<String, Object> values = const {}]) => AppLocalizations.of(this).t(key, values);
}

class AppLocalizationsDelegate extends LocalizationsDelegate<AppLocalizations> {
  const AppLocalizationsDelegate(this.api);
  final ApiClient api;

  @override
  bool isSupported(Locale locale) => ['en', 'vi', 'ja', 'ko', 'zh'].contains(locale.languageCode);

  @override
  Future<AppLocalizations> load(Locale locale) async {
    try {
      final catalog = await api.translationCatalog(locale.languageCode);
      return AppLocalizations(locale, catalog.entries);
    } catch (_) {
      return AppLocalizations(locale, const {});
    }
  }

  @override
  bool shouldReload(AppLocalizationsDelegate old) => old.api != api;
}
