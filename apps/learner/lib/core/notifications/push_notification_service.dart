import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import '../api/api_client.dart';

class ForegroundPushNotification {
  const ForegroundPushNotification({
    required this.title,
    required this.body,
    required this.data,
  });
  final String? title;
  final String? body;
  final Map<String, dynamic> data;
}

class PushNotificationService {
  PushNotificationService._();

  static final instance = PushNotificationService._();

  static const _apiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const _appId = String.fromEnvironment('FIREBASE_APP_ID');
  static const _messagingSenderId =
      String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID');
  static const _projectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
  static const _iosBundleId = String.fromEnvironment('FIREBASE_IOS_BUNDLE_ID');

  static const FirebaseOptions _firebaseOptions = FirebaseOptions(
    apiKey: _apiKey,
    appId: _appId,
    messagingSenderId: _messagingSenderId,
    projectId: _projectId,
    iosBundleId: _iosBundleId,
  );

  static bool get isConfigured =>
      _apiKey.isNotEmpty &&
      _appId.isNotEmpty &&
      _messagingSenderId.isNotEmpty &&
      _projectId.isNotEmpty;

  final _foregroundMessages =
      StreamController<ForegroundPushNotification>.broadcast();
  final _openedMessages = StreamController<Map<String, dynamic>>.broadcast();
  bool _ready = false;
  RemoteMessage? _initialMessage;
  StreamSubscription<RemoteMessage>? _foregroundSubscription;
  StreamSubscription<RemoteMessage>? _openedSubscription;
  StreamSubscription<String>? _tokenSubscription;
  ApiClient? _registeredApi;
  String? _registeredAccessToken;
  String? _registeredToken;

  Stream<ForegroundPushNotification> get onForegroundMessage =>
      _foregroundMessages.stream;
  Stream<Map<String, dynamic>> get onOpenedMessage => _openedMessages.stream;

  Future<void> initialize() async {
    if (_ready || !isConfigured) return;
    try {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp(options: _firebaseOptions);
      }
      FirebaseMessaging.onBackgroundMessage(
          firebasePushBackgroundMessageHandler);
      final messaging = FirebaseMessaging.instance;
      await messaging.setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );
      _foregroundSubscription = FirebaseMessaging.onMessage.listen((message) {
        if (!_foregroundMessages.isClosed) {
          _foregroundMessages.add(ForegroundPushNotification(
            title: message.notification?.title ??
                message.data['title']?.toString(),
            body: message.notification?.body ??
                message.data['body']?.toString(),
            data: message.data,
          ));
        }
      });
      _openedSubscription =
          FirebaseMessaging.onMessageOpenedApp.listen(_publishOpenedMessage);
      _initialMessage = await messaging.getInitialMessage();
      _ready = true;
    } catch (error) {
      debugPrint('Push notification initialization failed: $error');
    }
  }

  Map<String, dynamic>? takeInitialMessage() {
    final message = _initialMessage;
    _initialMessage = null;
    return message?.data;
  }

  Future<void> registerForUser({
    required ApiClient api,
    required String accessToken,
    required bool notificationsEnabled,
  }) async {
    if (!notificationsEnabled) {
      await unregisterForUser();
      return;
    }
    if (!_ready) return;
    try {
      final messaging = FirebaseMessaging.instance;
      final permission = await messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      if (permission.authorizationStatus != AuthorizationStatus.authorized &&
          permission.authorizationStatus != AuthorizationStatus.provisional) {
        return;
      }
      if (Platform.isIOS) {
        // APNs may not have issued its device token immediately after the
        // permission prompt. Wait briefly before asking Firebase for its token.
        for (var attempt = 0; attempt < 12; attempt++) {
          if (await messaging.getAPNSToken() != null) break;
          await Future<void>.delayed(const Duration(milliseconds: 250));
        }
      }
      await _tokenSubscription?.cancel();
      final token = await messaging.getToken();
      if (token == null || token.isEmpty) return;
      await api.registerPushToken(token,
          accessToken: accessToken,
          platform: Platform.isIOS ? 'ios' : 'android');
      _registeredApi = api;
      _registeredAccessToken = accessToken;
      _registeredToken = token;
      _tokenSubscription = messaging.onTokenRefresh.listen((nextToken) {
        _registeredToken = nextToken;
        unawaited(() async {
          try {
            final activeToken = api.currentSession?.accessToken ??
                _registeredAccessToken ??
                accessToken;
            await api.registerPushToken(nextToken,
                accessToken: activeToken,
                platform: Platform.isIOS ? 'ios' : 'android');
          } catch (error) {
            debugPrint('Push token refresh registration failed: $error');
          }
        }());
      });
    } catch (error) {
      debugPrint('Push token registration failed: $error');
    }
  }

  Future<void> unregisterForUser() async {
    final token = _registeredToken;
    final api = _registeredApi;
    final accessToken = _registeredAccessToken;
    _registeredToken = null;
    _registeredApi = null;
    _registeredAccessToken = null;
    await _tokenSubscription?.cancel();
    _tokenSubscription = null;
    final activeToken = api?.currentSession?.accessToken ?? accessToken;
    if (token == null || api == null || activeToken == null) return;
    try {
      await api.unregisterPushToken(token, accessToken: activeToken);
    } catch (error) {
      debugPrint('Push token removal failed: $error');
    }
  }

  void _publishOpenedMessage(RemoteMessage message) {
    if (!_openedMessages.isClosed) _openedMessages.add(message.data);
  }

  Future<void> dispose() async {
    await _foregroundSubscription?.cancel();
    await _openedSubscription?.cancel();
    await _tokenSubscription?.cancel();
    await _foregroundMessages.close();
    await _openedMessages.close();
  }
}

@pragma('vm:entry-point')
Future<void> firebasePushBackgroundMessageHandler(RemoteMessage message) async {
  if (!PushNotificationService.isConfigured) return;
  if (Firebase.apps.isEmpty) {
    await Firebase.initializeApp(
        options: PushNotificationService._firebaseOptions);
  }
}
