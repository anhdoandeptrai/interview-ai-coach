import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/storage/token_store.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/auth_view_model.dart';
import '../learner/learner_home_page.dart';
import 'login_page.dart';

class AuthGate extends StatefulWidget {
  const AuthGate(
      {required this.api,
      required this.store,
      required this.onLocaleChanged,
      super.key});
  final ApiClient api;
  final TokenStore store;
  final ValueChanged<Locale> onLocaleChanged;

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  late final AuthViewModel _viewModel;

  @override
  void initState() {
    super.initState();
    _viewModel = AuthViewModel(api: widget.api, store: widget.store)
      ..restoreSession();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _viewModel,
        builder: (context, _) {
          if (_viewModel.loading) {
            return Scaffold(
              body: Center(
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  const AppBrand(width: 220, height: 96),
                  const SizedBox(height: 22),
                  SizedBox(
                      width: 120,
                      child: LinearProgressIndicator(
                          borderRadius: BorderRadius.circular(99))),
                  const SizedBox(height: 12),
                  Text(context.tr('common-loading-workspace')),
                ]),
              ),
            );
          }
          final session = _viewModel.session;
          final profile = _viewModel.profile;
          final settings = _viewModel.settings;
          if (session == null || profile == null || settings == null) {
            return LoginPage(viewModel: _viewModel);
          }
          return LearnerHomePage(
            key: ValueKey(
                session.user['id'] ?? session.user['email'] ?? 'learner'),
            api: widget.api,
            session: session,
            profile: profile,
            settings: settings,
            onLocaleChanged: widget.onLocaleChanged,
            onSignOut: _viewModel.signOut,
          );
        },
      );

  @override
  void dispose() {
    _viewModel.dispose();
    super.dispose();
  }
}
