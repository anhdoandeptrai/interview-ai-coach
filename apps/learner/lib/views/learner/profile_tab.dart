import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';

class ProfileTab extends StatefulWidget {
  const ProfileTab({
    required this.profile,
    required this.settings,
    required this.initials,
    required this.onOpenNotifications,
    required this.unreadNotificationCount,
    required this.onOpenProfile,
    required this.cvDocuments,
    required this.uploadingCv,
    required this.onUploadCv,
    required this.onUpdatePrivacy,
    required this.onUpdateProfile,
    required this.onLocaleChanged,
    required this.onSignOut,
    super.key,
  });

  final UserProfile profile;
  final UserSettings settings;
  final String initials;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final VoidCallback onOpenProfile;
  final List<DocumentStatus> cvDocuments;
  final bool uploadingCv;
  final Future<void> Function() onUploadCv;
  final Future<void> Function(String field, bool value) onUpdatePrivacy;
  final Future<void> Function(
      {required String displayName,
      required String phone,
      required String bio}) onUpdateProfile;
  final ValueChanged<Locale> onLocaleChanged;
  final Future<void> Function() onSignOut;

  @override
  State<ProfileTab> createState() => _ProfileTabState();
}

class _ProfileTabState extends State<ProfileTab> {
  late final TextEditingController _nameController;
  late final TextEditingController _phoneController;
  late final TextEditingController _bioController;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _nameController = TextEditingController(text: widget.profile.displayName);
    _phoneController = TextEditingController(text: widget.profile.phone ?? '');
    _bioController = TextEditingController(text: widget.profile.bio ?? '');
  }

  @override
  void didUpdateWidget(covariant ProfileTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.profile.displayName != widget.profile.displayName) {
      _nameController.text = widget.profile.displayName;
    }
    if (oldWidget.profile.phone != widget.profile.phone) {
      _phoneController.text = widget.profile.phone ?? '';
    }
    if (oldWidget.profile.bio != widget.profile.bio) {
      _bioController.text = widget.profile.bio ?? '';
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _bioController.dispose();
    super.dispose();
  }

  Future<void> _saveProfile() async {
    final name = _nameController.text.trim();
    if (name.length < 2) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Tên hiển thị cần có ít nhất 2 ký tự.')));
      return;
    }
    setState(() => _saving = true);
    try {
      await widget.onUpdateProfile(
        displayName: name,
        phone: _phoneController.text,
        bio: _bioController.text,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Đã lưu thông tin hồ sơ.')));
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Không thể lưu hồ sơ: $error')));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _updateAiConsent(String field, bool enabled) async {
    if (enabled) {
      final accepted = await showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(field == 'gemini-text'
              ? 'Cho phép xử lý văn bản bằng Gemini?'
              : 'Cho phép biểu cảm ảnh hưởng điểm?'),
          content: Text(field == 'gemini-text'
              ? 'Khi bật, văn bản CV/câu trả lời cần thiết có thể được gửi từ máy chủ tới Gemini để tạo câu hỏi, phân tích CV, chấm nội dung hoặc trả lời chat sau buổi luyện. Hệ thống giảm thông tin nhận dạng trực tiếp trước khi gửi. Không gửi ảnh, khung hình, video, âm thanh hay phân bố biểu cảm.'
              : 'Khi bật, thống kê biểu cảm tổng hợp được xử lý trên thiết bị sẽ góp phần vào điểm delivery và điểm readiness. Không có nhãn/phân bố biểu cảm riêng lẻ gửi cho nhà tuyển dụng. Bạn có thể tắt lại bất cứ lúc nào.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: const Text('Để sau'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('Đồng ý'),
            ),
          ],
        ),
      );
      if (accepted != true) return;
    }
    try {
      await widget.onUpdatePrivacy(field, enabled);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể lưu lựa chọn: $error')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return SafeArea(
      child: ListView(
        padding: AppUi.pagePadding,
        children: [
          Center(
            child: CircleAvatar(
              radius: 42,
              backgroundColor: Theme.of(context).colorScheme.primaryContainer,
              child: Text(_initials(widget.profile.displayName),
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                      color: Theme.of(context).colorScheme.onPrimaryContainer,
                      fontWeight: FontWeight.w800)),
            ),
          ),
          const SizedBox(height: 14),
          Center(
              child: Text(widget.profile.displayName,
                  style: Theme.of(context)
                      .textTheme
                      .titleLarge
                      ?.copyWith(fontWeight: FontWeight.w800))),
          const SizedBox(height: 4),
          Center(
              child: Text(widget.profile.email,
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant))),
          const SizedBox(height: 28),
          Card.filled(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.email_outlined),
                  title: Text(l10n.t('profile-email')),
                  subtitle: Text(widget.profile.email),
                ),
                const Divider(height: 1, indent: 16, endIndent: 16),
                ListTile(
                  leading: const Icon(Icons.timer_outlined),
                  title: Text(l10n.t('profile-practice-target')),
                  subtitle: Text(
                      '${widget.settings.defaultDurationSeconds ~/ 60} phút mỗi buổi'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Thông tin cá nhân',
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 12),
                  TextField(
                      controller: _nameController,
                      textInputAction: TextInputAction.next,
                      decoration:
                          const InputDecoration(labelText: 'Tên hiển thị')),
                  const SizedBox(height: 12),
                  TextField(
                      controller: _phoneController,
                      keyboardType: TextInputType.phone,
                      textInputAction: TextInputAction.next,
                      decoration:
                          const InputDecoration(labelText: 'Số điện thoại')),
                  const SizedBox(height: 12),
                  TextField(
                      controller: _bioController,
                      maxLines: 3,
                      decoration:
                          const InputDecoration(labelText: 'Giới thiệu')),
                  const SizedBox(height: 12),
                  Align(
                      alignment: Alignment.centerRight,
                      child: FilledButton.icon(
                          onPressed: _saving ? null : _saveProfile,
                          icon: _saving
                              ? const SizedBox(
                                  width: 18,
                                  height: 18,
                                  child:
                                      CircularProgressIndicator(strokeWidth: 2))
                              : const Icon(Icons.save_outlined),
                          label: const Text('Lưu hồ sơ'))),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Icon(Icons.translate_rounded,
                        color: Theme.of(context).colorScheme.primary),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(l10n.t('language-title'),
                              style: Theme.of(context)
                                  .textTheme
                                  .titleSmall
                                  ?.copyWith(fontWeight: FontWeight.w800)),
                          Text(l10n.t('language-description'),
                              style: Theme.of(context).textTheme.bodySmall),
                        ],
                      ),
                    ),
                  ]),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 7,
                    runSpacing: 7,
                    children: [
                      ('vi', 'VI'),
                      ('en', 'EN'),
                      ('ja', 'JA'),
                      ('ko', 'KO'),
                      ('zh', 'ZH'),
                    ].map((language) {
                      final (code, label) = language;
                      final selected =
                          Localizations.localeOf(context).languageCode == code;
                      return ChoiceChip(
                        label: Text(label),
                        selected: selected,
                        onSelected: (_) => widget.onLocaleChanged(Locale(code)),
                      );
                    }).toList(),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 8, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(l10n.t('profile-public-title'),
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text(l10n.t('profile-public-description'),
                      style: Theme.of(context).textTheme.bodySmall),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: Text(l10n.t('profile-show-email')),
                    subtitle: Text(l10n.t('profile-show-email-hint')),
                    value: widget.settings.publicEmail,
                    onChanged: (value) =>
                        widget.onUpdatePrivacy('email', value),
                  ),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: Text(l10n.t('profile-show-bio')),
                    value: widget.settings.publicBio,
                    onChanged: (value) => widget.onUpdatePrivacy('bio', value),
                  ),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: Text(l10n.t('profile-show-cv')),
                    subtitle: Text(l10n.t('profile-show-cv-hint')),
                    value: widget.settings.publicCv,
                    onChanged: (value) => widget.onUpdatePrivacy('cv', value),
                  ),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: Text(l10n.t('profile-accept-messages')),
                    subtitle: Text(l10n.t('profile-accept-messages-hint')),
                    value: widget.settings.allowRecruiterMessages,
                    onChanged: (value) =>
                        widget.onUpdatePrivacy('messages', value),
                  ),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: Text(l10n.t('profile-research-consent')),
                    subtitle: Text(l10n.t('profile-research-consent-hint')),
                    value: widget.settings.researchDataConsent,
                    onChanged: (value) =>
                        widget.onUpdatePrivacy('research', value),
                  ),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Cho phép AI bên ngoài xử lý văn bản'),
                    subtitle: const Text(
                        'CV và câu trả lời chỉ được gửi tới AI đang cấu hình sau khi bạn đồng ý. Ảnh, video, âm thanh và dữ liệu khuôn mặt không gửi đi.'),
                    value: widget.settings.geminiTextConsent,
                    onChanged: (value) =>
                        _updateAiConsent('gemini-text', value),
                  ),
                  SwitchListTile.adaptive(
                    contentPadding: EdgeInsets.zero,
                    title: const Text(
                        'Dùng tín hiệu khuôn mặt trong điểm readiness'),
                    subtitle: const Text(
                        'Tín hiệu nhìn về camera, tư thế đầu và biểu cảm được tính trên thiết bị; có thể ảnh hưởng điểm tổng hợp và thứ hạng readiness. Tắt nếu bạn không muốn dùng các tín hiệu này.'),
                    value: widget.settings.facialScoringConsent,
                    onChanged: (value) =>
                        _updateAiConsent('facial-scoring', value),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.description_outlined,
                          color: Theme.of(context).colorScheme.primary),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(l10n.t('profile-personal-cv'),
                            style: Theme.of(context)
                                .textTheme
                                .titleMedium
                                ?.copyWith(fontWeight: FontWeight.w800)),
                      ),
                      IconButton(
                        tooltip: l10n.t('profile-upload-cv'),
                        onPressed:
                            widget.uploadingCv ? null : widget.onUploadCv,
                        icon: widget.uploadingCv
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child:
                                    CircularProgressIndicator(strokeWidth: 2))
                            : const Icon(Icons.upload_file_outlined),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (widget.cvDocuments.isEmpty)
                    Text(l10n.t('profile-add-cv-hint'),
                        style: Theme.of(context).textTheme.bodyMedium)
                  else ...[
                    Text(widget.cvDocuments.first.filename,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 4),
                    Text(
                      widget.cvDocuments.first.status == 'READY'
                          ? l10n.t('profile-cv-ready')
                          : l10n.t('common-processing'),
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: widget.uploadingCv ? null : widget.onUploadCv,
                      icon: const Icon(Icons.swap_horiz),
                      label: Text(l10n.t('profile-replace-cv')),
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          OutlinedButton.icon(
              onPressed: widget.onSignOut,
              icon: const Icon(Icons.logout),
              label: Text(l10n.t('auth-sign-out'))),
        ],
      ),
    );
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return '${parts.first.substring(0, 1)}${parts.last.substring(0, 1)}'
        .toUpperCase();
  }
}
