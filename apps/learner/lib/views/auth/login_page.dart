import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/auth_view_model.dart';
import 'register_page.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({required this.viewModel, super.key});
  final AuthViewModel viewModel;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController(text: 'devuser@gmail.com');
  final _password = TextEditingController(text: '123456');
  bool _showRegister = false;
  bool _showPassword = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    await widget.viewModel.signIn(_email.text.trim(), _password.text);
  }

  @override
  Widget build(BuildContext context) {
    if (_showRegister) {
      return RegisterPage(
        viewModel: widget.viewModel,
        onBack: () => setState(() => _showRegister = false),
      );
    }
    return AnimatedBuilder(
      animation: widget.viewModel,
      builder: (context, _) {
        final error = widget.viewModel.error;
        final scheme = Theme.of(context).colorScheme;
        return Scaffold(
          body: Stack(children: [
            Positioned(
                top: -120,
                right: -80,
                child: _Glow(color: scheme.primaryContainer, size: 280)),
            Positioned(
                bottom: -160,
                left: -100,
                child: _Glow(color: scheme.tertiaryContainer, size: 300)),
            SafeArea(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 480),
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(24, 44, 24, 32),
                    children: [
                      const AppBrand(),
                      const SizedBox(height: 36),
                      Text(context.tr('auth-welcome-back'),
                          style: Theme.of(context)
                              .textTheme
                              .headlineMedium
                              ?.copyWith(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 8),
                      Text(context.tr('auth-learner-description'),
                          style: Theme.of(context)
                              .textTheme
                              .bodyLarge
                              ?.copyWith(
                                  color: Theme.of(context)
                                      .colorScheme
                                      .onSurfaceVariant)),
                      const SizedBox(height: 28),
                      if (error != null) ...[
                        _AuthError(message: error),
                        const SizedBox(height: 16),
                      ],
                      Form(
                        key: _formKey,
                        child: AutofillGroup(
                          child: Column(
                            children: [
                              TextFormField(
                                controller: _email,
                                keyboardType: TextInputType.emailAddress,
                                textInputAction: TextInputAction.next,
                                autofillHints: const [AutofillHints.username],
                                decoration: InputDecoration(
                                    labelText: context.tr('auth-email'),
                                    prefixIcon: Icon(Icons.mail_outline)),
                                validator: (value) =>
                                    value == null || !value.contains('@')
                                        ? context.tr('errors-invalid-email')
                                        : null,
                              ),
                              const SizedBox(height: 16),
                              TextFormField(
                                controller: _password,
                                obscureText: !_showPassword,
                                textInputAction: TextInputAction.done,
                                autofillHints: const [AutofillHints.password],
                                onFieldSubmitted: (_) => _submit(),
                                decoration: InputDecoration(
                                    labelText: context.tr('auth-password'),
                                    prefixIcon: const Icon(Icons.lock_outline),
                                    helperText:
                                        context.tr('auth-password-minimum'),
                                    suffixIcon: IconButton(
                                      tooltip: context.tr('auth-show-password'),
                                      onPressed: () => setState(
                                          () => _showPassword = !_showPassword),
                                      icon: Icon(_showPassword
                                          ? Icons.visibility_off_outlined
                                          : Icons.visibility_outlined),
                                    )),
                                validator: (value) =>
                                    value == null || value.length < 6
                                        ? context.tr('auth-password-minimum')
                                        : null,
                              ),
                              const SizedBox(height: 24),
                              SizedBox(
                                width: double.infinity,
                                child: FilledButton.icon(
                                  onPressed: widget.viewModel.submitting
                                      ? null
                                      : _submit,
                                  icon: widget.viewModel.submitting
                                      ? const SizedBox(
                                          width: 18,
                                          height: 18,
                                          child: CircularProgressIndicator(
                                              strokeWidth: 2),
                                        )
                                      : const Icon(Icons.login),
                                  label: Text(widget.viewModel.submitting
                                      ? context.tr('auth-signing-in')
                                      : context.tr('auth-sign-in')),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),
                      Center(
                        child: TextButton(
                          onPressed: widget.viewModel.submitting
                              ? null
                              : () => setState(() => _showRegister = true),
                          child:
                              Text(context.tr('auth-create-learner-account')),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ]),
        );
      },
    );
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }
}

class _Glow extends StatelessWidget {
  const _Glow({required this.color, required this.size});
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => IgnorePointer(
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
              shape: BoxShape.circle, color: color.withValues(alpha: .55)),
        ),
      );
}

class _AuthError extends StatelessWidget {
  const _AuthError({required this.message});
  final String message;

  @override
  Widget build(BuildContext context) => Card.filled(
        color: Theme.of(context).colorScheme.errorContainer,
        child: ListTile(
          leading: Icon(Icons.error_outline,
              color: Theme.of(context).colorScheme.onErrorContainer),
          title: Text(message,
              style: TextStyle(
                  color: Theme.of(context).colorScheme.onErrorContainer)),
        ),
      );
}
