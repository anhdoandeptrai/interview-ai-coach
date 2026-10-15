import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/auth_view_model.dart';

class RegisterPage extends StatefulWidget {
  const RegisterPage({
    required this.viewModel,
    required this.onBack,
    super.key,
  });

  final AuthViewModel viewModel;
  final VoidCallback onBack;

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final _formKey = GlobalKey<FormState>();
  final _displayName = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirmPassword = TextEditingController();
  bool _showPassword = false;
  bool _showConfirmPassword = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    await widget.viewModel.register(
      displayName: _displayName.text.trim(),
      email: _email.text.trim(),
      password: _password.text,
    );
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: widget.viewModel,
        builder: (context, _) {
          final error = widget.viewModel.error;
          final scheme = Theme.of(context).colorScheme;
          return Scaffold(
            appBar: AppBar(
              leading: IconButton(
                  onPressed: widget.viewModel.submitting ? null : widget.onBack,
                  icon: const Icon(Icons.arrow_back)),
              title: Text(context.tr('auth-create-account')),
            ),
            body: Stack(children: [
              Positioned(
                  top: -130,
                  right: -100,
                  child:
                      _RegisterGlow(color: scheme.primaryContainer, size: 300)),
              SafeArea(
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 480),
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(24, 28, 24, 32),
                      children: [
                        const AppBrand(width: 190, height: 96),
                        const SizedBox(height: 24),
                        Text(context.tr('auth-start-practice-journey'),
                            style: Theme.of(context)
                                .textTheme
                                .headlineMedium
                                ?.copyWith(fontWeight: FontWeight.w800)),
                        const SizedBox(height: 8),
                        Text(context.tr('auth-register-description'),
                            style: Theme.of(context)
                                .textTheme
                                .bodyLarge
                                ?.copyWith(
                                    color: Theme.of(context)
                                        .colorScheme
                                        .onSurfaceVariant)),
                        const SizedBox(height: 28),
                        if (error != null) ...[
                          _RegistrationError(message: error),
                          const SizedBox(height: 16),
                        ],
                        Form(
                          key: _formKey,
                          child: AutofillGroup(
                            child: Column(
                              children: [
                                TextFormField(
                                  controller: _displayName,
                                  textCapitalization: TextCapitalization.words,
                                  textInputAction: TextInputAction.next,
                                  autofillHints: const [AutofillHints.name],
                                  decoration: InputDecoration(
                                      labelText:
                                          context.tr('auth-display-name'),
                                      prefixIcon: Icon(Icons.person_outline)),
                                  validator: (value) =>
                                      value == null || value.trim().length < 2
                                          ? context
                                              .tr('errors-display-name-minimum')
                                          : null,
                                ),
                                const SizedBox(height: 16),
                                TextFormField(
                                  controller: _email,
                                  keyboardType: TextInputType.emailAddress,
                                  textCapitalization: TextCapitalization.none,
                                  autocorrect: false,
                                  enableSuggestions: false,
                                  textInputAction: TextInputAction.next,
                                  autofillHints: const [AutofillHints.email],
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
                                  textInputAction: TextInputAction.next,
                                  autofillHints: const [
                                    AutofillHints.newPassword
                                  ],
                                  decoration: InputDecoration(
                                      labelText: context.tr('auth-password'),
                                      helperText:
                                          context.tr('auth-password-minimum'),
                                      prefixIcon:
                                          const Icon(Icons.lock_outline),
                                      suffixIcon: IconButton(
                                        tooltip:
                                            context.tr('auth-show-password'),
                                        onPressed: () => setState(() =>
                                            _showPassword = !_showPassword),
                                        icon: Icon(_showPassword
                                            ? Icons.visibility_off_outlined
                                            : Icons.visibility_outlined),
                                      )),
                                  validator: (value) =>
                                      value == null || value.length < 6
                                          ? context.tr('auth-password-minimum')
                                          : null,
                                ),
                                const SizedBox(height: 16),
                                TextFormField(
                                  controller: _confirmPassword,
                                  obscureText: !_showConfirmPassword,
                                  textInputAction: TextInputAction.done,
                                  autofillHints: const [
                                    AutofillHints.newPassword
                                  ],
                                  onFieldSubmitted: (_) => _submit(),
                                  decoration: InputDecoration(
                                      labelText:
                                          context.tr('auth-confirm-password'),
                                      prefixIcon:
                                          const Icon(Icons.lock_reset_outlined),
                                      suffixIcon: IconButton(
                                        tooltip:
                                            context.tr('auth-show-password'),
                                        onPressed: () => setState(() =>
                                            _showConfirmPassword =
                                                !_showConfirmPassword),
                                        icon: Icon(_showConfirmPassword
                                            ? Icons.visibility_off_outlined
                                            : Icons.visibility_outlined),
                                      )),
                                  validator: (value) => value != _password.text
                                      ? context.tr('errors-password-mismatch')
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
                                        : const Icon(Icons.person_add_alt_1),
                                    label: Text(widget.viewModel.submitting
                                        ? context.tr('auth-creating-account')
                                        : context.tr('auth-create-account')),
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
                                  : widget.onBack,
                              child: Text(
                                  context.tr('auth-already-have-account'))),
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

  @override
  void dispose() {
    _displayName.dispose();
    _email.dispose();
    _password.dispose();
    _confirmPassword.dispose();
    super.dispose();
  }
}

class _RegisterGlow extends StatelessWidget {
  const _RegisterGlow({required this.color, required this.size});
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

class _RegistrationError extends StatelessWidget {
  const _RegistrationError({required this.message});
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
