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
  final _email = TextEditingController();
  final _password = TextEditingController();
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
                      registerSelected: false,
                      onLogin: () {},
                      onRegister: widget.viewModel.submitting
                          ? null
                          : () => setState(() => _showRegister = true),
                    ),
                    const SizedBox(height: 22),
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
                              textCapitalization: TextCapitalization.none,
                              autocorrect: false,
                              enableSuggestions: false,
                              textInputAction: TextInputAction.next,
                              autofillHints: const [AutofillHints.username],
                              decoration: InputDecoration(
                                  labelText: context.tr('auth-email'),
                                  hintText: 'tensinhvien@uef.edu.vn',
                                  prefixIcon: const Icon(Icons.mail_outline)),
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
                    const SizedBox(height: 16),
                    const _PrivacyNotice(),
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
    _email.dispose();
    _password.dispose();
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
            label: 'Đăng nhập',
            selected: !registerSelected,
            onTap: onLogin,
            icon: Icons.lock_outline_rounded,
          ),
          _AuthModeOption(
            label: 'Tạo tài khoản',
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
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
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

class _PrivacyNotice extends StatelessWidget {
  const _PrivacyNotice();

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: scheme.primaryContainer.withValues(alpha: .46),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: scheme.primary.withValues(alpha: .08)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.shield_outlined, color: scheme.primary, size: 19),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Minh bạch AI & quyền riêng tư',
                    style: Theme.of(context)
                        .textTheme
                        .titleSmall
                        ?.copyWith(fontWeight: FontWeight.w800)),
                const SizedBox(height: 4),
                Text(
                  'CV và câu trả lời được lưu theo tài khoản để phục vụ luyện tập. Xử lý văn bản bằng Gemini chỉ bật khi bạn đồng ý; quyền camera và micro được yêu cầu khi vào phòng luyện.',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: scheme.onSurfaceVariant,
                        height: 1.35,
                      ),
                ),
              ],
            ),
          ),
        ],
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
