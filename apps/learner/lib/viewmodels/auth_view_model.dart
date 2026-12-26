import 'package:flutter/foundation.dart';

import '../core/api/api_client.dart';
import '../core/storage/token_store.dart';

class AuthViewModel extends ChangeNotifier {
  AuthViewModel({required ApiClient api, required TokenStore store})
      : _api = api,
        _store = store {
    _api.onSessionRefreshed = _persistRefreshedSession;
  }

  final ApiClient _api;
  final TokenStore _store;

  Session? session;
  UserProfile? profile;
  UserSettings? settings;
  bool loading = true;
  bool submitting = false;
  String? error;

  void clearError() {
    if (error == null) return;
    error = null;
    notifyListeners();
  }

  Future<void> restoreSession() async {
    final saved = await _store.read();
    if (saved != null) {
      try {
        _api.setSession(saved);
        await _hydrate(saved);
      } catch (_) {
        _api.setSession(null);
        await _store.clear();
      }
    }
    loading = false;
    notifyListeners();
  }

  Future<void> signIn(String email, String password) async {
    submitting = true;
    error = null;
    notifyListeners();
    try {
      await _signInAndPersist(email, password);
    } catch (exception) {
      error = exception.toString();
    } finally {
      submitting = false;
      notifyListeners();
    }
  }

  Future<void> register({
    required String email,
    required String password,
    required String displayName,
  }) async {
    submitting = true;
    error = null;
    notifyListeners();
    try {
      await _api.register(
          email: email, password: password, displayName: displayName);
      await _signInAndPersist(email, password);
    } catch (exception) {
      error = exception.toString();
    } finally {
      submitting = false;
      notifyListeners();
    }
  }

  Future<void> signOut() async {
    final current = session;
    if (current != null) await _api.logout(current);
    await _store.clear();
    session = null;
    profile = null;
    settings = null;
    _api.setSession(null);
    error = null;
    notifyListeners();
  }

  Future<void> _hydrate(Session value) async {
    _api.setSession(value);
    final loadedProfile = await _api.me(value.accessToken);
    final activeSession = _api.currentSession ?? value;
    final loadedSettings = await _api.settings(activeSession.accessToken);
    session = activeSession;
    profile = loadedProfile;
    settings = loadedSettings;
  }

  Future<void> _signInAndPersist(String email, String password) async {
    final signedIn = await _api.login(email, password);
    final roles =
        List<String>.from(signedIn.user['roles'] as List? ?? const []);
    if (!roles.contains('LEARNER')) {
      throw ApiException(
          'This mobile app is for learner accounts. Please use the recruiter or university admin workspace.');
    }
    await _hydrate(signedIn);
    await _store.write(session ?? signedIn);
  }

  void _persistRefreshedSession(Session refreshed) {
    session = refreshed;
    _store.write(refreshed);
    if (profile == null || settings == null) return;
    notifyListeners();
  }

  @override
  void dispose() {
    if (_api.onSessionRefreshed == _persistRefreshedSession) {
      _api.onSessionRefreshed = null;
    }
    super.dispose();
  }
}
