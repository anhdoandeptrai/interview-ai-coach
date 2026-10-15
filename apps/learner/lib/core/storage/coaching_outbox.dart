import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../api/api_client.dart';

class CoachingOutboxItem {
  const CoachingOutboxItem({required this.sessionId, required this.idempotencyKey, required this.summary});
  final String sessionId;
  final String idempotencyKey;
  final CoachingSummary summary;

  Map<String, dynamic> toJson() => {'sessionId': sessionId, 'idempotencyKey': idempotencyKey, 'summary': summary.toJson()};

  factory CoachingOutboxItem.fromJson(Map<String, dynamic> json) => CoachingOutboxItem(
        sessionId: json['sessionId'] as String,
        idempotencyKey: json['idempotencyKey'] as String,
        summary: CoachingSummary.fromJson(Map<String, dynamic>.from(json['summary'] as Map)),
      );
}

class CoachingOutbox {
  const CoachingOutbox();
  static const _key = 'interview.coaching-outbox.v1';
  static const _storage = FlutterSecureStorage();

  Future<List<CoachingOutboxItem>> read() async {
    final raw = await _storage.read(key: _key);
    if (raw == null) return [];
    try {
      final value = jsonDecode(raw) as List;
      return value.map((item) => CoachingOutboxItem.fromJson(Map<String, dynamic>.from(item as Map))).toList();
    } catch (_) {
      await clear();
      return [];
    }
  }

  Future<void> upsert(CoachingOutboxItem item) async {
    final items = await read();
    final next = [...items.where((current) => current.sessionId != item.sessionId), item];
    await _storage.write(key: _key, value: jsonEncode(next.map((entry) => entry.toJson()).toList()));
  }

  Future<void> remove(String sessionId) async {
    final next = (await read()).where((item) => item.sessionId != sessionId).map((item) => item.toJson()).toList();
    if (next.isEmpty) {
      await clear();
    } else {
      await _storage.write(key: _key, value: jsonEncode(next));
    }
  }

  Future<void> clear() => _storage.delete(key: _key);
}
