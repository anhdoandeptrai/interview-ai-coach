import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/auth_view_model.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({required this.viewModel, super.key});
  final AuthViewModel viewModel;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _loginFormKey = GlobalKey<FormState>();
  final _registerFormKey = GlobalKey<FormState>();
  final _displayName = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirmPassword = TextEditingController();
  bool _showRegister = false;
  bool _showPassword = false;
  bool _showConfirmPassword = false;

  void _setAuthMode(bool register) {
    if (_showRegister == register) return;
    FocusManager.instance.primaryFocus?.unfocus();
    widget.viewModel.clearError();
    setState(() => _showRegister = register);
  }

  Future<void> _submit() async {
    final formKey = _showRegister ? _registerFormKey : _loginFormKey;
    if (!formKey.currentState!.validate()) return;
    if (_showRegister) {
      await widget.viewModel.register(
        displayName: _displayName.text.trim(),
        email: _email.text.trim(),
        password: _password.text,
      );
    } else {
      await widget.viewModel.signIn(_email.text.trim(), _password.text);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.viewModel,
      builder: (context, _) {
        final rawError = widget.viewModel.error;
        final error = rawError == null
            ? null
            : AppLocalizations.of(context).errorMessage(rawError);
        return Scaffold(
          body: SafeArea(
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 480),
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(24, 16, 24, 28),
                  children: [
                    const AppBrand(width: 230, height: 112),
                    const SizedBox(height: 16),
                    _AuthModeSwitch(
                      registerSelected: _showRegister,
                      onLogin: widget.viewModel.submitting
                          ? null
                          : () => _setAuthMode(false),
                      onRegister: widget.viewModel.submitting
                          ? null
                          : () => _setAuthMode(true),
                    ),
                    const SizedBox(height: 22),
                    AppAnimatedValue(
                        value: _showRegister,
                        child: Text(
                            context.tr(_showRegister
                                ? 'auth-intro-register-title'
                                : 'auth-intro-title'),
                            textAlign: TextAlign.center,
                            style: Theme.of(context)
                                .textTheme
                                .headlineSmall
                                ?.copyWith(fontWeight: FontWeight.w800))),
                    const SizedBox(height: 8),
                    Text(context.tr('auth-intro-hint'),
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color:
                                Theme.of(context).colorScheme.onSurfaceVariant,
                            height: 1.45)),
                    const SizedBox(height: 22),
                    if (error != null) ...[
                      AppReveal(
                          key: ValueKey(error),
                          child: _AuthError(message: error)),
                      const SizedBox(height: 16),
                    ],
                    AnimatedSize(
                        duration: AppMotion.duration(context, 240),
                        alignment: Alignment.topCenter,
                        curve: Curves.easeOutCubic,
                        child: Form(
                          key: _showRegister ? _registerFormKey : _loginFormKey,
                          child: AutofillGroup(
                            child: Column(
                              children: [
                                if (_showRegister) ...[
                                  TextFormField(
                                    controller: _displayName,
                                    textCapitalization:
                                        TextCapitalization.words,
                                    textInputAction: TextInputAction.next,
                                    autofillHints: const [AutofillHints.name],
                                    decoration: InputDecoration(
                                      labelText:
                                          context.tr('auth-display-name'),
                                      prefixIcon:
                                          const Icon(Icons.person_outline),
                                    ),
                                    validator: (value) => value == null ||
                                            value.trim().length < 2
                                        ? context
                                            .tr('errors-display-name-minimum')
                                        : null,
                                  ),
                                  const SizedBox(height: 16),
                                ],
                                TextFormField(
                                  controller: _email,
                                  keyboardType: TextInputType.emailAddress,
                                  textCapitalization: TextCapitalization.none,
                                  autocorrect: false,
                                  enableSuggestions: false,
                                  textInputAction: TextInputAction.next,
                                  autofillHints: [
                                    _showRegister
                                        ? AutofillHints.email
                                        : AutofillHints.username,
                                  ],
                                  decoration: InputDecoration(
                                      labelText: context.tr('auth-email'),
                                      hintText: 'name@uef.edu.vn',
                                      prefixIcon:
                                          const Icon(Icons.mail_outline)),
                                  validator: (value) =>
                                      value == null || !value.contains('@')
                                          ? context.tr('errors-invalid-email')
                                          : null,
                                ),
                                const SizedBox(height: 16),
                                TextFormField(
                                  controller: _password,
                                  obscureText: !_showPassword,
                                  textInputAction: _showRegister
                                      ? TextInputAction.next
                                      : TextInputAction.done,
                                  autofillHints: [
                                    _showRegister
                                        ? AutofillHints.newPassword
                                        : AutofillHints.password,
                                  ],
                                  onFieldSubmitted:
                                      _showRegister ? null : (_) => _submit(),
                                  decoration: InputDecoration(
                                      labelText: context.tr('auth-password'),
                                      prefixIcon:
                                          const Icon(Icons.lock_outline),
                                      helperText:
                                          context.tr('auth-password-minimum'),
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
                                if (_showRegister) ...[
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
                                      ),
                                    ),
                                    validator: (value) => value !=
                                            _password.text
                                        ? context.tr('errors-password-mismatch')
                                        : null,
                                  ),
                                ],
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
                                        : Icon(_showRegister
                                            ? Icons.person_add_alt_1
                                            : Icons.login),
                                    label: Text(widget.viewModel.submitting
                                        ? context.tr(_showRegister
                                            ? 'auth-creating-account'
                                            : 'auth-signing-in')
                                        : context.tr(_showRegister
                                            ? 'auth-create-account'
                                            : 'auth-sign-in')),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        )),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  @override
  void dispose() {
    _displayName.dispose();
    _email.dispose();
    _password.dispose();
    _confirmPassword.dispose();
    super.dispose();
  }
}

class _AuthModeSwitch extends StatelessWidget {
  const _AuthModeSwitch({
    required this.registerSelected,
    required this.onLogin,
    required this.onRegister,
  });
  final bool registerSelected;
  final VoidCallback? onLogin;
  final VoidCallback? onRegister;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: const Color(0xFFE9EDFF),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(children: [
          _AuthModeOption(
            label: context.tr('auth-sign-in'),
            selected: !registerSelected,
            onTap: onLogin,
            icon: Icons.lock_outline_rounded,
          ),
          _AuthModeOption(
            label: context.tr('auth-create-account'),
            selected: registerSelected,
            onTap: onRegister,
            icon: Icons.person_add_alt_1_outlined,
          ),
        ]),
      );
}

class _AuthModeOption extends StatelessWidget {
  const _AuthModeOption({
    required this.label,
    required this.selected,
    required this.onTap,
    required this.icon,
  });
  final String label;
  final bool selected;
  final VoidCallback? onTap;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Expanded(
      child: Material(
        color: selected ? scheme.surface : Colors.transparent,
        borderRadius: BorderRadius.circular(11),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(11),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon,
                    size: 15,
                    color: selected ? scheme.primary : scheme.onSurfaceVariant),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(label,
                      maxLines: 2,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.labelMedium?.copyWith(
                            color: selected
                                ? scheme.primary
                                : scheme.onSurfaceVariant,
                            fontWeight: FontWeight.w800,
                          )),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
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
