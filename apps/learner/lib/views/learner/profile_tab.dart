import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';
import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';

class ProfileTab extends StatefulWidget {
  const ProfileTab({
    required this.profile,
    required this.settings,
    required this.cvDocuments,
    required this.uploadingCv,
    required this.onUploadCv,
    this.onDeleteCv,
    required this.onUpdatePrivacy,
    required this.onUpdateProfile,
    required this.onLocaleChanged,
    required this.onSignOut,
    super.key,
  });

  final UserProfile profile;
  final UserSettings settings;
  final List<DocumentStatus> cvDocuments;
  final bool uploadingCv;
  final Future<void> Function() onUploadCv;
  final Future<void> Function(DocumentStatus document)? onDeleteCv;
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
    final l10n = AppLocalizations.of(context);
    final name = _nameController.text.trim();
    if (name.length < 2) {
      await showUefNoticeDialog(
        context,
        title: l10n.t('common-error'),
        message: l10n.t('errors-display-name-minimum'),
        actionLabel: l10n.t('common-close'),
        tone: UefNoticeTone.error,
      );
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
        setState(() => _saving = false);
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-success'),
          message: l10n.t('profile-save-success'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.success,
        );
      }
    } catch (_) {
      if (mounted) {
        setState(() => _saving = false);
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('profile-save-error'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _updateAiConsent(String field, bool enabled) async {
    final l10n = AppLocalizations.of(context);
    if (enabled) {
      final accepted = await showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          scrollable: true,
          title: Text(l10n.t(field == 'gemini-text'
              ? 'profile-ai-text-confirm-title'
              : 'profile-ai-face-confirm-title')),
          content: Text(l10n.t(field == 'gemini-text'
              ? 'profile-ai-text-confirm-description'
              : 'profile-ai-face-confirm-description')),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: Text(l10n.t('common-later')),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: Text(l10n.t('common-agree')),
            ),
          ],
        ),
      );
      if (accepted != true) return;
    }
    try {
      await widget.onUpdatePrivacy(field, enabled);
    } catch (_) {
      if (mounted) {
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('profile-privacy-save-error'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
      }
    }
  }

  Future<void> _updatePrivacySafe(String field, bool value) async {
    final l10n = AppLocalizations.of(context);
    try {
      await widget.onUpdatePrivacy(field, value);
    } catch (_) {
      if (mounted) {
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('profile-privacy-save-error'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final languageCode = Localizations.localeOf(context).languageCode;
    final currentLanguage = _languageName(languageCode);
    final currentCv = widget.cvDocuments.isEmpty
        ? l10n.t('profile-cv-empty')
        : widget.cvDocuments.first.filename;

    return SafeArea(
      bottom: false,
      child: ListView(
        // The scaffold extends its body behind the floating navigation bar.
        // Keep enough scrollable space for the last profile controls to clear it.
        padding: EdgeInsets.fromLTRB(
          14,
          10,
          14,
          88 + MediaQuery.viewPaddingOf(context).bottom,
        ),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF1E40AF), Color(0xFF2563EB)],
              ),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x181E40AF),
                  blurRadius: 16,
                  offset: Offset(0, 6),
                ),
              ],
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 23,
                      backgroundColor: Colors.white,
                      child: Text(
                        _initials(widget.profile.displayName),
                        style:
                            Theme.of(context).textTheme.titleMedium?.copyWith(
                                  color: Theme.of(context).colorScheme.primary,
                                  fontWeight: FontWeight.w900,
                                ),
                      ),
                    ),
                    const SizedBox(width: 11),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.profile.displayName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .titleMedium
                                ?.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800,
                                ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            widget.profile.email,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .labelSmall
                                ?.copyWith(color: Colors.white70),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          _sectionCard(
            key: const ValueKey('profile-personal-info'),
            icon: Icons.person_outline_rounded,
            title: l10n.t('profile-personal-info'),
            subtitle: widget.profile.displayName,
            children: [
              TextField(
                controller: _nameController,
                textInputAction: TextInputAction.next,
                decoration:
                    InputDecoration(labelText: l10n.t('profile-display-name')),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _phoneController,
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                decoration:
                    InputDecoration(labelText: l10n.t('profile-phone-number')),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _bioController,
                maxLines: 3,
                decoration:
                    InputDecoration(labelText: l10n.t('profile-short-bio')),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: _saving ? null : _saveProfile,
                  icon: _saving
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.save_outlined),
                  label: Text(l10n.t('profile-save')),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          _sectionCard(
            key: const ValueKey('profile-language'),
            icon: Icons.translate_rounded,
            title: l10n.t('language-title'),
            subtitle: currentLanguage,
            children: [
              Text(l10n.t('language-description'),
                  style: Theme.of(context).textTheme.bodySmall),
              const SizedBox(height: 10),
              Wrap(
                spacing: 7,
                runSpacing: 4,
                children: [
                  ('vi', 'Tiếng Việt'),
                  ('en', 'English'),
                ].map((language) {
                  final (code, label) = language;
                  return ChoiceChip(
                    label: Text(label),
                    selected: languageCode == code,
                    onSelected: (_) => widget.onLocaleChanged(Locale(code)),
                  );
                }).toList(),
              ),
            ],
          ),
          const SizedBox(height: 8),
          _sectionCard(
            key: const ValueKey('profile-privacy'),
            icon: Icons.shield_outlined,
            title: l10n.t('profile-public-title'),
            subtitle: l10n.t('profile-privacy-summary'),
            children: [
              Text(l10n.t('profile-public-description'),
                  style: Theme.of(context).textTheme.bodySmall),
              const SizedBox(height: 8),
              _privacySwitch(
                title: l10n.t('profile-show-email'),
                subtitle: l10n.t('profile-show-email-hint'),
                value: widget.settings.publicEmail,
                onChanged: (value) => _updatePrivacySafe('email', value),
              ),
              _privacySwitch(
                title: l10n.t('profile-show-bio'),
                subtitle: l10n.t('profile-show-bio-hint'),
                value: widget.settings.publicBio,
                onChanged: (value) => _updatePrivacySafe('bio', value),
              ),
              _privacySwitch(
                title: l10n.t('profile-show-cv'),
                subtitle: l10n.t('profile-show-cv-hint'),
                value: widget.settings.publicCv,
                onChanged: (value) => _updatePrivacySafe('cv', value),
              ),
              _privacySwitch(
                title: l10n.t('profile-accept-messages'),
                subtitle: l10n.t('profile-accept-messages-hint'),
                value: widget.settings.allowRecruiterMessages,
                onChanged: (value) => _updatePrivacySafe('messages', value),
              ),
              _privacySwitch(
                title: l10n.t('profile-research-consent'),
                subtitle: l10n.t('profile-research-consent-hint'),
                value: widget.settings.researchDataConsent,
                onChanged: (value) => _updatePrivacySafe('research', value),
              ),
              const Divider(height: 20),
              _privacySwitch(
                title: l10n.t('profile-ai-text-title'),
                subtitle: l10n.t('profile-ai-text-hint'),
                value: widget.settings.geminiTextConsent,
                onChanged: (value) => _updateAiConsent('gemini-text', value),
              ),
              _privacySwitch(
                title: l10n.t('profile-ai-face-title'),
                subtitle: l10n.t('profile-ai-face-hint'),
                value: widget.settings.facialScoringConsent,
                onChanged: (value) => _updateAiConsent('facial-scoring', value),
              ),
            ],
          ),
          const SizedBox(height: 8),
          _sectionCard(
            key: const ValueKey('profile-cv'),
            icon: Icons.description_outlined,
            title: l10n.t('profile-personal-cv'),
            subtitle: currentCv,
            children: [
              if (widget.cvDocuments.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(l10n.t('profile-add-cv-hint')),
                )
              else ...[
                for (final document in widget.cvDocuments)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.picture_as_pdf_outlined),
                    title: Text(
                      document.filename,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    subtitle: Text(document.status == 'READY'
                        ? l10n.t('profile-cv-ready')
                        : document.status == 'FAILED'
                            ? l10n.t('profile-cv-failed')
                            : l10n.t('common-processing')),
                    trailing: IconButton(
                      tooltip: l10n.t('common-delete'),
                      onPressed: widget.uploadingCv || widget.onDeleteCv == null
                          ? null
                          : () => widget.onDeleteCv!(document),
                      icon: const Icon(Icons.delete_outline_rounded),
                    ),
                  ),
              ],
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: widget.uploadingCv ? null : widget.onUploadCv,
                  icon: widget.uploadingCv
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : Icon(widget.cvDocuments.isEmpty
                          ? Icons.upload_file_outlined
                          : Icons.swap_horiz),
                  label: Text(l10n.t(widget.cvDocuments.isEmpty
                      ? 'profile-upload-cv'
                      : 'profile-replace-cv')),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: widget.onSignOut,
            icon: const Icon(Icons.logout),
            label: Text(l10n.t('auth-sign-out')),
          ),
        ],
      ),
    );
  }

  Widget _sectionCard({
    required Key key,
    required IconData icon,
    required String title,
    required String subtitle,
    required List<Widget> children,
  }) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: ExpansionTile(
        key: key,
        initiallyExpanded: false,
        tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        childrenPadding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
        leading: Icon(icon, color: Theme.of(context).colorScheme.primary),
        title: Text(
          title,
          style: Theme.of(context)
              .textTheme
              .titleSmall
              ?.copyWith(fontWeight: FontWeight.w800),
        ),
        subtitle: Text(subtitle, maxLines: 1, overflow: TextOverflow.ellipsis),
        children: children,
      ),
    );
  }

  Widget _privacySwitch({
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return SwitchListTile.adaptive(
      dense: true,
      contentPadding: EdgeInsets.zero,
      title: Text(title),
      subtitle: Text(subtitle),
      value: value,
      onChanged: onChanged,
    );
  }

  String _languageName(String code) => switch (code) {
        'vi' => 'Tiếng Việt',
        _ => 'English',
      };

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return '${parts.first.substring(0, 1)}${parts.last.substring(0, 1)}'
        .toUpperCase();
  }
}
