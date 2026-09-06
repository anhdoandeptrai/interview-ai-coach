import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';

class ProfileTab extends StatelessWidget {
  const ProfileTab({
    required this.profile,
    required this.settings,
    required this.cvDocuments,
    required this.uploadingCv,
    required this.onUploadCv,
    required this.onUpdatePrivacy,
    required this.onLocaleChanged,
    required this.onSignOut,
    super.key,
  });

  final UserProfile profile;
  final UserSettings settings;
  final List<DocumentStatus> cvDocuments;
  final bool uploadingCv;
  final Future<void> Function() onUploadCv;
  final Future<void> Function(String field, bool value) onUpdatePrivacy;
  final ValueChanged<Locale> onLocaleChanged;
  final Future<void> Function() onSignOut;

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
                child: Text(_initials(profile.displayName),
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        color: Theme.of(context).colorScheme.onPrimaryContainer,
                        fontWeight: FontWeight.w800)),
              ),
            ),
            const SizedBox(height: 14),
            Center(
                child: Text(profile.displayName,
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.w800))),
            const SizedBox(height: 4),
            Center(
                child: Text(profile.email,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color:
                            Theme.of(context).colorScheme.onSurfaceVariant))),
            const SizedBox(height: 28),
            Card.filled(
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.email_outlined),
                    title: Text(l10n.t('profile-email')),
                    subtitle: Text(profile.email),
                  ),
                  const Divider(height: 1, indent: 16, endIndent: 16),
                  ListTile(
                    leading: const Icon(Icons.timer_outlined),
                    title: Text(l10n.t('profile-practice-target')),
                    subtitle: Text(
                        '${settings.defaultDurationSeconds ~/ 60} minutes per session'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            Card(
              child: ListTile(
                leading: const Icon(Icons.translate),
                title: Text(l10n.t('language-title')),
                subtitle: Text(l10n.t('language-description')),
                trailing: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: Localizations.localeOf(context).languageCode,
                    items: const [
                      DropdownMenuItem(value: 'en', child: Text('English')),
                      DropdownMenuItem(value: 'vi', child: Text('Tiếng Việt')),
                      DropdownMenuItem(value: 'ja', child: Text('日本語')),
                      DropdownMenuItem(value: 'ko', child: Text('한국어')),
                      DropdownMenuItem(value: 'zh', child: Text('中文')),
                    ],
                    onChanged: (value) { if (value != null) onLocaleChanged(Locale(value)); },
                  ),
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
                      value: settings.publicEmail,
                      onChanged: (value) => onUpdatePrivacy('email', value),
                    ),
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: Text(l10n.t('profile-show-bio')),
                      value: settings.publicBio,
                      onChanged: (value) => onUpdatePrivacy('bio', value),
                    ),
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: Text(l10n.t('profile-show-cv')),
                      subtitle: Text(l10n.t('profile-show-cv-hint')),
                      value: settings.publicCv,
                      onChanged: (value) => onUpdatePrivacy('cv', value),
                    ),
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: Text(l10n.t('profile-accept-messages')),
                      subtitle: Text(l10n.t('profile-accept-messages-hint')),
                      value: settings.allowRecruiterMessages,
                      onChanged: (value) => onUpdatePrivacy('messages', value),
                    ),
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: Text(l10n.t('profile-research-consent')),
                      subtitle: Text(l10n.t('profile-research-consent-hint')),
                      value: settings.researchDataConsent,
                      onChanged: (value) => onUpdatePrivacy('research', value),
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
                          onPressed: uploadingCv ? null : onUploadCv,
                          icon: uploadingCv
                              ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(strokeWidth: 2))
                              : const Icon(Icons.upload_file_outlined),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    if (cvDocuments.isEmpty)
                      Text(l10n.t('profile-add-cv-hint'),
                          style: Theme.of(context).textTheme.bodyMedium)
                    else ...[
                      Text(cvDocuments.first.filename,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      Text(
                        cvDocuments.first.status == 'READY'
                            ? l10n.t('profile-cv-ready')
                            : l10n.t('common-processing'),
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: Theme.of(context).colorScheme.onSurfaceVariant),
                      ),
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        onPressed: uploadingCv ? null : onUploadCv,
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
                onPressed: onSignOut,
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
