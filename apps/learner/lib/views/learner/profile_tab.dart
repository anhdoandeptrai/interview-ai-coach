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
  final _formKey = GlobalKey<FormState>();
  final Set<String> _pendingPrivacy = {};
  final Set<String> _deletingCv = {};
  final _detailRevision = ValueNotifier<int>(0);

  void _updateState(VoidCallback update) {
    setState(update);
    _detailRevision.value++;
  }

  Future<void> _openDetail(String titleKey, Widget Function() content) async {
    await Navigator.of(context).push<void>(MaterialPageRoute(
      builder: (routeContext) => ValueListenableBuilder<int>(
        valueListenable: _detailRevision,
        builder: (_, __, ___) => Scaffold(
          appBar: AppBar(title: Text(routeContext.tr(titleKey))),
          body: SafeArea(
            child: ListView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.all(20),
              children: [content()],
            ),
          ),
        ),
      ),
    ));
  }

  bool _saving = false;
  bool _pickingCv = false;
  bool _signingOut = false;
  bool _confirmingPrivacy = false;

  bool get _dirty =>
      _nameController.text.trim() != widget.profile.displayName ||
      _phoneController.text.trim() != (widget.profile.phone ?? '') ||
      _bioController.text.trim() != (widget.profile.bio ?? '');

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
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (oldWidget.profile.displayName != widget.profile.displayName &&
          (_saving || _nameController.text == oldWidget.profile.displayName)) {
        _nameController.text = widget.profile.displayName;
      }
      if (oldWidget.profile.phone != widget.profile.phone &&
          (_saving ||
              _phoneController.text == (oldWidget.profile.phone ?? ''))) {
        _phoneController.text = widget.profile.phone ?? '';
      }
      if (oldWidget.profile.bio != widget.profile.bio &&
          (_saving || _bioController.text == (oldWidget.profile.bio ?? ''))) {
        _bioController.text = widget.profile.bio ?? '';
      }
      _detailRevision.value++;
    });
  }

  @override
  void dispose() {
    _detailRevision.dispose();
    _nameController.dispose();
    _phoneController.dispose();
    _bioController.dispose();
    super.dispose();
  }

  Future<void> _saveProfile() async {
    final l10n = AppLocalizations.of(context);
    final name = _nameController.text.trim();
    if (_saving) return;
    FocusManager.instance.primaryFocus?.unfocus();
    if (_formKey.currentState?.validate() != true) {
      final formContext = _formKey.currentContext;
      if (formContext != null) {
        await Scrollable.ensureVisible(formContext,
            duration: AppMotion.duration(context, 180));
      }
      return;
    }
    _updateState(() => _saving = true);
    try {
      await widget.onUpdateProfile(
        displayName: name,
        phone: _phoneController.text,
        bio: _bioController.text,
      );
      if (mounted) {
        _updateState(() => _saving = false);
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
        _updateState(() => _saving = false);
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('profile-save-error'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
      }
    } finally {
      if (mounted) _updateState(() => _saving = false);
    }
  }

  Future<void> _updateAiConsent(String field, bool enabled) =>
      _changePrivacy(field, enabled, confirm: enabled);

  Future<void> _updatePrivacySafe(String field, bool value) =>
      _changePrivacy(field, value);

  Future<void> _changePrivacy(String field, bool enabled,
      {bool confirm = false}) async {
    if (_pendingPrivacy.isNotEmpty) return;
    final l10n = AppLocalizations.of(context);
    _updateState(() {
      _pendingPrivacy.add(field);
      _confirmingPrivacy = confirm;
    });
    try {
      if (confirm) {
        final textConsent = field == 'gemini-text';
        final accepted = await showDialog<bool>(
            context: context,
            builder: (dialogContext) => AlertDialog(
                  scrollable: true,
                  title: Text(l10n.t(textConsent
                      ? 'profile-ai-text-confirm-title'
                      : 'profile-ai-face-confirm-title')),
                  content: Text(l10n.t(textConsent
                      ? 'profile-ai-text-confirm-description'
                      : 'profile-ai-face-confirm-description')),
                  actions: [
                    TextButton(
                        onPressed: () => Navigator.pop(dialogContext, false),
                        child: Text(l10n.t('common-later'))),
                    FilledButton(
                        onPressed: () => Navigator.pop(dialogContext, true),
                        child: Text(l10n.t('common-agree'))),
                  ],
                ));
        if (accepted != true || !mounted) return;
        _updateState(() => _confirmingPrivacy = false);
      }
      await widget.onUpdatePrivacy(field, enabled);
    } catch (_) {
      if (mounted) {
        _updateState(() {
          _pendingPrivacy.remove(field);
          _confirmingPrivacy = false;
        });
        await _notice('profile-privacy-save-error');
      }
    } finally {
      if (mounted) {
        _updateState(() {
          _pendingPrivacy.remove(field);
          _confirmingPrivacy = false;
        });
      }
    }
  }

  Future<void> _notice(String message) => showUefNoticeDialog(context,
      title: context.tr('common-error'),
      message: context.tr(message),
      actionLabel: context.tr('common-close'),
      tone: UefNoticeTone.error);

  Future<void> _uploadCv() async {
    if (_pickingCv || widget.uploadingCv) return;
    _updateState(() => _pickingCv = true);
    try {
      await widget.onUploadCv();
    } catch (_) {
      if (mounted) {
        _updateState(() => _pickingCv = false);
        await _notice('profile-upload-error');
      }
    } finally {
      if (mounted) _updateState(() => _pickingCv = false);
    }
  }

  Future<void> _deleteCv(DocumentStatus document) async {
    if (_deletingCv.contains(document.id) || widget.onDeleteCv == null) return;
    _updateState(() => _deletingCv.add(document.id));
    try {
      // The owner callback already asks for confirmation before deleting.
      await widget.onDeleteCv!(document);
    } catch (_) {
      if (mounted) {
        _updateState(() => _deletingCv.remove(document.id));
        await _notice('profile-delete-cv-error');
      }
    } finally {
      if (mounted) _updateState(() => _deletingCv.remove(document.id));
    }
  }

  Future<void> _signOut() async {
    if (_signingOut) return;
    _updateState(() => _signingOut = true);
    try {
      final accepted = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
                scrollable: true,
                title: Text(context.tr('auth-sign-out')),
                content: Text(context.tr('profile-sign-out-confirm')),
                actions: [
                  TextButton(
                      onPressed: () => Navigator.pop(dialogContext, false),
                      child: Text(context.tr('common-cancel'))),
                  FilledButton(
                      onPressed: () => Navigator.pop(dialogContext, true),
                      style: FilledButton.styleFrom(
                          backgroundColor: Theme.of(context).colorScheme.error,
                          foregroundColor:
                              Theme.of(context).colorScheme.onError),
                      child: Text(context.tr('auth-sign-out'))),
                ],
              ));
      if (accepted == true && mounted) await widget.onSignOut();
    } catch (_) {
      if (mounted) await _notice('profile-sign-out-error');
    } finally {
      if (mounted) _updateState(() => _signingOut = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final textScale =
        (MediaQuery.textScalerOf(context).scale(14) / 14).clamp(1.0, 2.0);
    final topPad = MediaQuery.paddingOf(context).top;
    return ListView(
      key: const PageStorageKey('profile-scroll'),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: EdgeInsets.only(
        bottom: 104 +
            (textScale - 1) * 32 +
            MediaQuery.viewPaddingOf(context).bottom,
      ),
      children: [
        _topAccountSheet(topPad),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _groupTitle('profile-career-group'),
              _menuGroup([
                _menuRow(
                  key: const ValueKey('profile-personal-info'),
                  icon: Icons.person_outline_rounded,
                  title: context.tr('profile-personal-info'),
                  subtitle: '',
                  onTap: () =>
                      _openDetail('profile-personal-info', _personalForm),
                ),
                _menuRow(
                  key: const ValueKey('profile-cv'),
                  icon: Icons.description_outlined,
                  title: context.tr('profile-personal-cv'),
                  subtitle: context.tr(
                      widget.cvDocuments.isEmpty
                          ? 'profile-cv-empty'
                          : 'profile-cv-library',
                      {'count': widget.cvDocuments.length}),
                  trailingBadge: widget.cvDocuments.isNotEmpty
                      ? '${widget.cvDocuments.length}'
                      : null,
                  onTap: () => _openDetail('profile-personal-cv', _cvCard),
                ),
              ]),
              _groupTitle('profile-preferences-group'),
              _languageCard(textScale),
              _groupTitle('profile-data-group'),
              _menuGroup([
                _sectionCard(
                  key: const ValueKey('profile-privacy'),
                  icon: Icons.visibility_outlined,
                  title: context.tr('profile-public-title'),
                  subtitle: '',
                  children: () => [
                    _privacySwitch(
                        field: 'email',
                        title: context.tr('profile-show-email'),
                        subtitle: context.tr('profile-show-email-hint'),
                        value: widget.settings.publicEmail),
                    _privacySwitch(
                        field: 'bio',
                        title: context.tr('profile-show-bio'),
                        subtitle: context.tr('profile-show-bio-hint'),
                        value: widget.settings.publicBio),
                    _privacySwitch(
                        field: 'cv',
                        title: context.tr('profile-show-cv'),
                        subtitle: context.tr('profile-show-cv-hint'),
                        value: widget.settings.publicCv),
                    _privacySwitch(
                        field: 'messages',
                        title: context.tr('profile-accept-messages'),
                        subtitle: context.tr('profile-accept-messages-hint'),
                        value: widget.settings.allowRecruiterMessages),
                  ],
                ),
                _sectionCard(
                  key: const ValueKey('profile-ai-data'),
                  icon: Icons.tune_rounded,
                  title: context.tr('profile-ai-data-title'),
                  subtitle: '',
                  children: () => [
                    _privacySwitch(
                        field: 'gemini-text',
                        title: context.tr('profile-ai-text-title'),
                        subtitle: context.tr('profile-ai-text-hint'),
                        value: widget.settings.geminiTextConsent,
                        aiConsent: true),
                    _privacySwitch(
                        field: 'facial-scoring',
                        title: context.tr('profile-ai-face-title'),
                        subtitle: context.tr('profile-ai-face-hint'),
                        value: widget.settings.facialScoringConsent,
                        aiConsent: true),
                    _privacySwitch(
                        field: 'research',
                        title: context.tr('profile-research-consent'),
                        subtitle: context.tr('profile-research-consent-hint'),
                        value: widget.settings.researchDataConsent),
                  ],
                ),
              ]),
              const SizedBox(height: 22),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: scheme.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: dark
                        ? scheme.outlineVariant.withValues(alpha: .36)
                        : const Color(0xFFE8EDF3),
                  ),
                ),
                child: SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    key: const ValueKey('profile-sign-out'),
                    onPressed: _signingOut ? null : _signOut,
                    icon: const Icon(Icons.logout_rounded, size: 19),
                    label: Text(context.tr('auth-sign-out')),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: scheme.error,
                      side: BorderSide.none,
                      minimumSize: const Size.fromHeight(50),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _topAccountSheet(double topPad) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final phone = widget.profile.phone?.trim() ?? '';
    final bio = widget.profile.bio?.trim() ?? '';

    return Container(
      key: const ValueKey('profile-identity'),
      padding: EdgeInsets.fromLTRB(20, topPad + 16, 20, 20),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(24)),
        border: Border(
          bottom: BorderSide(
            color: dark
                ? scheme.outlineVariant.withValues(alpha: .35)
                : const Color(0xFFE6ECF2),
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            context.tr('profile-page-title'),
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                  fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
                  fontSize: 23,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -.35,
                ),
          ),
          const SizedBox(height: 18),
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 56,
                height: 56,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: dark
                      ? scheme.primaryContainer.withValues(alpha: .45)
                      : const Color(0xFFEEF3FA),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: dark
                        ? scheme.outlineVariant.withValues(alpha: .45)
                        : const Color(0xFFDCE5F2),
                  ),
                ),
                child: Text(
                  _initials(widget.profile.displayName),
                  style: TextStyle(
                    fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
                    color: scheme.primary,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      widget.profile.displayName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontFamily:
                                'packages/interview_mobile_ui/SpaceGrotesk',
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            height: 1.2,
                          ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      widget.profile.email,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                            fontSize: 13,
                          ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      context.tr('profile-learner-label'),
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: scheme.primary,
                            fontWeight: FontWeight.w700,
                            fontSize: 11.5,
                          ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Material(
                color: dark
                    ? scheme.surfaceContainerHigh
                    : const Color(0xFFF3F5F9),
                shape: const CircleBorder(),
                child: IconButton(
                  tooltip: context.tr('profile-personal-info'),
                  constraints:
                      const BoxConstraints(minWidth: 40, minHeight: 40),
                  onPressed: () =>
                      _openDetail('profile-personal-info', _personalForm),
                  icon: Icon(Icons.edit_outlined,
                      color: scheme.onSurface, size: 18),
                ),
              ),
            ],
          ),
          if (phone.isNotEmpty || bio.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 14),
              child: Divider(
                height: 1,
                color: dark
                    ? scheme.outlineVariant.withValues(alpha: .35)
                    : const Color(0xFFEEF2F6),
              ),
            ),
            if (phone.isNotEmpty)
              Row(
                children: [
                  Icon(Icons.phone_outlined,
                      size: 15, color: scheme.onSurfaceVariant),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      phone,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurface,
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                          ),
                    ),
                  ),
                ],
              ),
            if (phone.isNotEmpty && bio.isNotEmpty) const SizedBox(height: 8),
            if (bio.isNotEmpty)
              Text(
                bio,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: scheme.onSurfaceVariant,
                      fontSize: 13,
                      height: 1.45,
                    ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _personalForm() => Form(
        key: _formKey,
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          TextFormField(
              key: const ValueKey('profile-name-field'),
              enabled: !_saving,
              controller: _nameController,
              textInputAction: TextInputAction.next,
              textCapitalization: TextCapitalization.words,
              autofillHints: const [AutofillHints.name],
              onChanged: (_) => _updateState(() {}),
              validator: (value) => (value?.trim().length ?? 0) < 2
                  ? context.tr('errors-display-name-minimum')
                  : null,
              decoration: InputDecoration(
                  labelText: context.tr('profile-display-name'),
                  prefixIcon: const Icon(Icons.person_outline_rounded))),
          const SizedBox(height: 14),
          TextFormField(
              key: const ValueKey('profile-phone-field'),
              enabled: !_saving,
              controller: _phoneController,
              keyboardType: TextInputType.phone,
              textInputAction: TextInputAction.next,
              autofillHints: const [AutofillHints.telephoneNumber],
              onChanged: (_) => _updateState(() {}),
              decoration: InputDecoration(
                  labelText: context.tr('profile-phone-number'),
                  prefixIcon: const Icon(Icons.phone_outlined))),
          const SizedBox(height: 14),
          TextFormField(
              key: const ValueKey('profile-bio-field'),
              enabled: !_saving,
              controller: _bioController,
              minLines: 3,
              maxLines: 5,
              onChanged: (_) => _updateState(() {}),
              decoration: InputDecoration(
                  labelText: context.tr('profile-short-bio'),
                  alignLabelWithHint: true)),
          const SizedBox(height: 12),
          Text(
              context.tr(_dirty ? 'profile-unsaved-hint' : 'profile-edit-hint'),
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant)),
          const SizedBox(height: 14),
          FilledButton.icon(
              onPressed: _saving || !_dirty ? null : _saveProfile,
              icon: _saving
                  ? const SizedBox.square(
                      dimension: 18,
                      child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.check_rounded, size: 20),
              label: Text(context.tr('profile-save'))),
        ]),
      );

  Widget _cvCard() {
    final busy = widget.uploadingCv || _pickingCv;
    final scheme = Theme.of(context).colorScheme;
    return _surface(
      key: const ValueKey('profile-cv'),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        _cardHeading(
            Icons.description_outlined,
            context.tr('profile-personal-cv'),
            context.tr(
                widget.cvDocuments.isEmpty
                    ? 'profile-cv-empty'
                    : 'profile-cv-library',
                {'count': widget.cvDocuments.length})),
        const SizedBox(height: 16),
        if (widget.cvDocuments.isEmpty)
          Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                  color: scheme.surfaceContainerLow,
                  borderRadius: BorderRadius.circular(14)),
              child:
                  Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Icon(Icons.upload_file_outlined,
                    color: scheme.primary, size: 25),
                const SizedBox(width: 12),
                Expanded(
                    child: Text(context.tr('profile-add-cv-hint'),
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: scheme.onSurfaceVariant, height: 1.45))),
              ]))
        else
          for (final document in widget.cvDocuments) ...[
            _documentRow(document, busy),
            const SizedBox(height: 10),
          ],
        const SizedBox(height: 14),
        OutlinedButton.icon(
            onPressed: busy ? null : _uploadCv,
            icon: busy
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.add_rounded, size: 20),
            label: Text(context.tr(widget.cvDocuments.isEmpty
                ? 'profile-upload-cv'
                : 'profile-add-another-cv'))),
      ]),
    );
  }

  Widget _documentRow(DocumentStatus document, bool busy) {
    final scheme = Theme.of(context).colorScheme;
    final deleting = _deletingCv.contains(document.id);
    final color = document.status == 'FAILED'
        ? scheme.error
        : document.status == 'READY'
            ? scheme.primary
            : scheme.onSurfaceVariant;
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 12, 4, 12),
      decoration: BoxDecoration(
          color: scheme.surfaceContainerLow,
          borderRadius: BorderRadius.circular(14)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
            padding: const EdgeInsets.only(top: 3),
            child: Icon(Icons.picture_as_pdf_outlined,
                color: scheme.primary, size: 23)),
        const SizedBox(width: 10),
        Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(document.filename,
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 5),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Padding(
                padding: const EdgeInsets.only(top: 2),
                child: Icon(
                    document.status == 'READY'
                        ? Icons.check_circle_outline_rounded
                        : document.status == 'FAILED'
                            ? Icons.error_outline_rounded
                            : Icons.schedule_rounded,
                    size: 15,
                    color: color)),
            const SizedBox(width: 5),
            Expanded(
                child: Text(
                    context.tr(document.status == 'READY'
                        ? 'profile-cv-ready'
                        : document.status == 'FAILED'
                            ? 'profile-cv-failed'
                            : 'common-processing'),
                    style: Theme.of(context)
                        .textTheme
                        .bodySmall
                        ?.copyWith(color: color))),
          ]),
        ])),
        IconButton(
            key: ValueKey('profile-delete-${document.id}'),
            tooltip: context.tr('common-delete'),
            onPressed: busy || deleting || widget.onDeleteCv == null
                ? null
                : () => _deleteCv(document),
            icon: deleting
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Icon(Icons.delete_outline_rounded,
                    color: scheme.error, size: 20)),
      ]),
    );
  }

  Widget _languageCard(double textScale) {
    final code = Localizations.localeOf(context).languageCode;
    final langLabel = code == 'vi' ? 'Tiếng Việt' : 'English';
    final inlineValue = textScale <= 1.35;
    return _menuGroup([
      _menuRow(
        key: const ValueKey('profile-language'),
        icon: Icons.translate_rounded,
        title: context.tr('language-title'),
        subtitle: inlineValue ? '' : langLabel,
        trailingText: inlineValue ? langLabel : null,
        onTap: () => showModalBottomSheet<void>(
          context: context,
          showDragHandle: true,
          isScrollControlled: true,
          builder: (sheetContext) => SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Text(sheetContext.tr('language-title'),
                    style: Theme.of(sheetContext).textTheme.titleLarge),
                const SizedBox(height: 16),
                for (final language in [
                  ('vi', 'Tiếng Việt'),
                  ('en', 'English')
                ])
                  ListTile(
                    title: Text(language.$2),
                    trailing: code == language.$1
                        ? const Icon(Icons.check_circle_rounded)
                        : null,
                    onTap: () {
                      Navigator.pop(sheetContext);
                      widget.onLocaleChanged(Locale(language.$1));
                    },
                  ),
              ]),
            ),
          ),
        ),
      ),
    ]);
  }

  Widget _sectionCard({
    required ValueKey<String> key,
    required IconData icon,
    required String title,
    required String subtitle,
    required List<Widget> Function() children,
  }) =>
      _menuRow(
        key: key,
        icon: icon,
        title: title,
        subtitle: subtitle,
        onTap: () => _openDetail(
          key.value == 'profile-privacy'
              ? 'profile-public-title'
              : 'profile-ai-data-title',
          () => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: children()),
        ),
      );

  Widget _menuGroup(List<Widget> rows) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return AppSurfaceCard(
      padding: EdgeInsets.zero,
      radius: 16,
      child: Column(children: [
        for (var i = 0; i < rows.length; i++) ...[
          if (i > 0)
            Divider(
                height: 1,
                indent: 62,
                endIndent: 16,
                color: dark
                    ? scheme.outlineVariant.withValues(alpha: .35)
                    : const Color(0xFFEEF2F6)),
          rows[i],
        ],
      ]),
    );
  }

  Widget _menuRow({
    required Key key,
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
    String? trailingBadge,
    String? trailingText,
  }) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return ListTile(
      key: key,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
      leading: _iconTile(icon),
      title: Text(title,
          style: Theme.of(context)
              .textTheme
              .titleSmall
              ?.copyWith(fontWeight: FontWeight.w700, fontSize: 15)),
      subtitle: subtitle.isEmpty
          ? null
          : Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(subtitle,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: scheme.onSurfaceVariant,
                      fontSize: 12.5,
                      height: 1.35)),
            ),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (trailingText != null) ...[
            Text(
              trailingText,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: scheme.onSurfaceVariant,
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
            ),
            const SizedBox(width: 4),
          ],
          if (trailingBadge != null) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
              decoration: BoxDecoration(
                color: dark
                    ? scheme.primaryContainer.withValues(alpha: .45)
                    : const Color(0xFFEEF3FA),
                borderRadius: BorderRadius.circular(99),
              ),
              child: Text(
                trailingBadge,
                style: TextStyle(
                  fontFamily: AppUi.dataFontFamily,
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: scheme.primary,
                ),
              ),
            ),
            const SizedBox(width: 4),
          ],
          Icon(Icons.chevron_right_rounded,
              size: 19, color: scheme.onSurfaceVariant.withValues(alpha: .7)),
        ],
      ),
      onTap: onTap,
    );
  }

  Widget _surface({required Key key, required Widget child}) => AppSurfaceCard(
        key: key,
        padding: const EdgeInsets.all(16),
        radius: 16,
        child: child,
      );

  Widget _cardHeading(IconData icon, String title, String subtitle) =>
      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _iconTile(icon),
        const SizedBox(width: 12),
        Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title,
              style: Theme.of(context)
                  .textTheme
                  .titleSmall
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          _description(subtitle),
        ])),
      ]);

  Widget _iconTile(IconData icon) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      width: 36,
      height: 36,
      decoration: BoxDecoration(
        color: dark ? scheme.surfaceContainerHigh : const Color(0xFFF3F5F9),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Icon(
        icon,
        color: dark ? scheme.onSurface : const Color(0xFF1E293B),
        size: 19,
      ),
    );
  }

  Widget _description(String text) => Text(text,
      style: Theme.of(context).textTheme.bodySmall?.copyWith(
          color: Theme.of(context).colorScheme.onSurfaceVariant, height: 1.45));

  Widget _groupTitle(String key) => Padding(
      padding: const EdgeInsets.fromLTRB(4, 22, 4, 8),
      child: Text(context.tr(key),
          style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
              fontSize: 12.5,
              fontWeight: FontWeight.w700)));

  Widget _privacySwitch(
      {required String field,
      required String title,
      required String subtitle,
      required bool value,
      bool aiConsent = false}) {
    final pending = _pendingPrivacy.contains(field);
    return Column(children: [
      SwitchListTile.adaptive(
          key: ValueKey('profile-setting-$field'),
          contentPadding: const EdgeInsets.symmetric(vertical: 5),
          title: Text(title,
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(fontWeight: FontWeight.w700)),
          subtitle: Padding(
              padding: const EdgeInsets.only(top: 4),
              child: _description(subtitle)),
          value: value,
          onChanged: _pendingPrivacy.isNotEmpty
              ? null
              : (value) => aiConsent
                  ? _updateAiConsent(field, value)
                  : _updatePrivacySafe(field, value)),
      if (pending && !_confirmingPrivacy)
        const LinearProgressIndicator(minHeight: 2),
    ]);
  }

  String _initials(String name) {
    final parts = name
        .trim()
        .split(RegExp(r'\s+'))
        .where((part) => part.isNotEmpty)
        .toList();
    if (parts.isEmpty) return '?';
    return parts
        .take(1)
        .followedBy(parts.length > 1 ? [parts.last] : <String>[])
        .map((part) => part.characters.first)
        .join()
        .toUpperCase();
  }
}
