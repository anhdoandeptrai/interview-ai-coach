import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../api/api_client.dart';

class TokenStore {
  const TokenStore();
  static const _key = 'interview.session';
  static const _localeKey = 'interview.locale';
  static const _storage = FlutterSecureStorage();
  Future<Session?> read() async {
    final raw = await _storage.read(key: _key);
    if (raw == null) return null;
    try {
      return Session.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  Future<void> write(Session session) =>
      _storage.write(key: _key, value: jsonEncode(session.toJson()));
  Future<void> clear() => _storage.delete(key: _key);
  Future<String?> readLocale() => _storage.read(key: _localeKey);
  Future<void> writeLocale(String locale) => _storage.write(key: _localeKey, value: locale);
}
