import 'package:flutter/material.dart';

import '../api/api_client.dart';
import 'local_vietnamese.dart';

class AppLocalizations {
  const AppLocalizations(this.locale, this.entries);
  final Locale locale;
  final Map<String, String> entries;

  static const _englishFallback = <String, String>{
    'common-clear': 'Clear search',
    'expression-angry': 'Angry',
    'expression-disgust': 'Disgust',
    'expression-fear': 'Fear',
    'expression-happy': 'Happy',
    'expression-sad': 'Sad',
    'expression-surprise': 'Surprised',
    'expression-neutral': 'Neutral',
    'expression-uncertain': 'Uncertain',
    'home-drill-focus': 'Focused interview',
    'home-drill-pitch': 'Presentation pitch',
    'home-drill-reflex': 'Quick practice',
    'home-highlight-job': 'Open opportunities',
    'home-quick-drills': 'Quick practice',
    'home-week-summary': '{count} sessions completed this week',
    'home-week-title': 'This week',
    'inbox-search-empty-message':
        'Try a recruiter, job title, or a word from the conversation.',
    'inbox-search-empty-title': 'No conversations found',
    'inbox-search-placeholder': 'Search recruiters or roles',
    'live-camera-expression-pending': 'Analyzing expression…',
    'live-camera-expression-signal': 'Expression',
    'live-camera-finish': 'Finish practice',
    'live-camera-local-analysis-note':
        'On-device coaching is for practice only.',
    'live-camera-model-pending': 'Preparing on-device analysis…',
  };

  String t(String key, [Map<String, Object> values = const {}]) {
    var value = entries[key] ??
        (locale.languageCode == 'vi'
            ? localVietnameseCatalog[key]
            : _englishFallback[key]) ??
        key;
    values.forEach((name, replacement) =>
        value = value.replaceAll('{$name}', '$replacement'));
    return value;
  }

  static AppLocalizations of(BuildContext context) =>
      Localizations.of<AppLocalizations>(context, AppLocalizations)!;
}

extension AppLocalizationContext on BuildContext {
  String tr(String key, [Map<String, Object> values = const {}]) =>
      AppLocalizations.of(this).t(key, values);
}

class AppLocalizationsDelegate extends LocalizationsDelegate<AppLocalizations> {
  const AppLocalizationsDelegate(this.api);
  final ApiClient api;

  @override
  bool isSupported(Locale locale) =>
      ['en', 'vi', 'ja', 'ko', 'zh'].contains(locale.languageCode);

  @override
  Future<AppLocalizations> load(Locale locale) async {
    final bundledEntries = locale.languageCode == 'vi'
        ? localVietnameseCatalog
        : const <String, String>{};
    try {
      final catalog = await api.translationCatalog(locale.languageCode);
      return AppLocalizations(locale, {...bundledEntries, ...catalog.entries});
    } catch (_) {
      return AppLocalizations(locale, bundledEntries);
    }
  }

  @override
  bool shouldReload(AppLocalizationsDelegate old) => old.api != api;
}
