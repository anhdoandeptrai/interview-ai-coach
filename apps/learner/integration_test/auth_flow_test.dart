import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:integration_test/integration_test.dart';
import 'package:interview_learner/core/api/api_client.dart';
import 'package:interview_learner/core/i18n/app_localizations.dart';
import 'package:interview_learner/core/storage/token_store.dart';
import 'package:interview_learner/viewmodels/auth_view_model.dart';
import 'package:interview_learner/views/auth/login_page.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('learner sign-in sends a challenge proof and shows API errors',
      (tester) async {
    final requests = <String>[];
    final client = MockClient((request) async {
      requests.add('${request.method} ${request.url.path}');
      if (request.url.path.endsWith('/auth/challenge')) {
        return _jsonResponse({
          'challengeId': 'integration-challenge',
          'nonce': 'integration-nonce',
          'salt': base64Url.encode(List<int>.filled(16, 7)).replaceAll('=', ''),
          'iterations': 1,
          'expiresIn': 300,
        }, 200);
      }
      if (request.url.path.endsWith('/auth/login')) {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['challengeId'], 'integration-challenge');
        expect((body['proof'] as String).length, greaterThan(20));
        return _jsonResponse({'message': 'Invalid test credentials'}, 401);
      }
      return _jsonResponse({'message': 'Unexpected test request'}, 500);
    });
    final api = ApiClient(baseUrl: 'https://integration.test/api/v1', client: client);
    final viewModel = AuthViewModel(api: api, store: const TokenStore());

    await tester.pumpWidget(MaterialApp(
      localizationsDelegates: const [_TestLocalizationsDelegate()],
      home: LoginPage(viewModel: viewModel),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField).at(0), 'learner@example.test');
    await tester.enterText(find.byType(TextFormField).at(1), 'wrong-password');
    await tester.tap(find.text('Sign in'));
    await tester.pumpAndSettle();

    expect(requests, [
      'POST /api/v1/auth/challenge',
      'POST /api/v1/auth/login',
    ]);
    expect(find.text('Invalid test credentials'), findsOneWidget);

    viewModel.dispose();
    api.dispose();
    client.close();
  });
}

http.Response _jsonResponse(Object value, int statusCode) => http.Response(
      jsonEncode(value),
      statusCode,
      headers: const {'content-type': 'application/json'},
    );

class _TestLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _TestLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) => true;

  @override
  Future<AppLocalizations> load(Locale locale) => SynchronousFuture(
        AppLocalizations(locale, const {
          'auth-email': 'Email',
          'auth-password': 'Password',
          'auth-password-minimum': 'Password must contain at least 6 characters',
          'auth-show-password': 'Show password',
          'auth-sign-in': 'Sign in',
          'auth-signing-in': 'Signing in',
          'auth-register': 'Register',
          'auth-privacy-title': 'Privacy',
          'auth-privacy-body': 'Your account data is protected.',
        }),
      );

  @override
  bool shouldReload(_TestLocalizationsDelegate old) => false;
}
