import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';
import 'practice_setup_sheet.dart';

class PracticeTab extends StatefulWidget {
  const PracticeTab({
    required this.viewModel,
    required this.onOpenNotifications,
    required this.unreadNotificationCount,
    required this.initials,
    required this.onOpenProfile,
    required this.onStartPractice,
    required this.onUploadDocument,
    required this.onDeleteDocument,
    required this.onOpenResult,
    super.key,
  });

  final LearnerViewModel viewModel;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;
  final VoidCallback onOpenProfile;
  final Future<void> Function(PracticeConfig config) onStartPractice;
  final Future<void> Function(String kind) onUploadDocument;
  final Future<void> Function(DocumentStatus document) onDeleteDocument;
  final Future<void> Function(PracticeSession session) onOpenResult;

  @override
  State<PracticeTab> createState() => _PracticeTabState();
}

class _PracticeTabState extends State<PracticeTab> {
  late PracticeMode _mode;
  String? _lastActiveSessionId;

  @override
  void initState() {
    super.initState();
    final active = widget.viewModel.practiceSession;
    _lastActiveSessionId = active?.id;
    _mode = active?.questionSet.mode == 'PRESENTATION'
        ? PracticeMode.presentation
        : PracticeMode.interview;
  }

  @override
  void didUpdateWidget(covariant PracticeTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    final active = widget.viewModel.practiceSession;
    if (active?.status == 'IN_PROGRESS' && active?.id != _lastActiveSessionId) {
      _lastActiveSessionId = active!.id;
      _mode = active.questionSet.mode == 'PRESENTATION'
          ? PracticeMode.presentation
          : PracticeMode.interview;
    }
  }

  @override
  Widget build(BuildContext context) {
    final viewModel = widget.viewModel;
    final document = _mode == PracticeMode.presentation
        ? viewModel.presentationDocument
        : viewModel.document;
    final kind = _mode == PracticeMode.presentation ? 'PRESENTATION' : 'CV';
    final recentSessions = viewModel.history
        .where((item) => item.status == 'COMPLETED')
        .take(2)
        .toList();
    final scheme = Theme.of(context).colorScheme;

    return SafeArea(
      bottom: false,
      child: RefreshIndicator(
        onRefresh: () async => Future.wait([
          viewModel.loadHistory(),
          viewModel.loadDocuments(),
        ]),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(
            16,
            12,
            16,
            88 + MediaQuery.viewPaddingOf(context).bottom,
          ),
          children: [
            Text(
              context.tr('practice-flow-title'),
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
                    fontSize: 27,
                    fontWeight: FontWeight.w800,
                    height: 1.08,
                  ),
            ),
            const SizedBox(height: 6),
            Text(
              context.tr('practice-flow-description'),
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: scheme.onSurfaceVariant,
                    height: 1.4,
                  ),
            ),
            const SizedBox(height: 22),
            _PracticeSectionHeading(
              title: context.tr('practice-choose-format'),
              subtitle: context.tr('practice-mode-helper'),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: _PracticeModeOption(
                    mode: PracticeMode.interview,
                    icon: Icons.mic_none_rounded,
                    subtitle: context.tr('practice-mode-interview-short'),
                    selected: _mode == PracticeMode.interview,
                    enabled: !viewModel.generating && !viewModel.uploading,
                    onTap: () => setState(() => _mode = PracticeMode.interview),
                  ),
                ),
                const SizedBox(width: 9),
                Expanded(
                  child: _PracticeModeOption(
                    mode: PracticeMode.presentation,
                    icon: Icons.co_present_outlined,
                    subtitle: context.tr('practice-mode-presentation-short'),
                    selected: _mode == PracticeMode.presentation,
                    enabled: !viewModel.generating && !viewModel.uploading,
                    onTap: () =>
                        setState(() => _mode = PracticeMode.presentation),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            _PracticeSectionHeading(
              title: context.tr('practice-source-heading'),
              subtitle: context.tr('practice-source-helper'),
            ),
            const SizedBox(height: 10),
            _SourceDocumentCard(
              kind: kind,
              document: document,
              loading: viewModel.documentsLoading,
              uploading: viewModel.uploading,
              onUpload: () => _showDocumentChoices(kind),
              onDelete: document == null
                  ? null
                  : () => widget.onDeleteDocument(document),
            ),
            const SizedBox(height: 12),
            SizedBox(
              height: 48,
              child: Builder(builder: (context) {
                final selectedDocument = document;
                final canStart = selectedDocument?.status == 'READY' &&
                    !viewModel.generating &&
                    !viewModel.uploading;
                return FilledButton.icon(
                  onPressed: canStart
                      ? () => unawaited(_configurePractice(selectedDocument!))
                      : null,
                  icon: const Icon(Icons.auto_awesome_rounded, size: 18),
                  label: Text(context.tr('practice-start-button')),
                );
              }),
            ),
            if (viewModel.error != null) ...[
              const SizedBox(height: 8),
              _PracticeMessage(
                icon: Icons.error_outline_rounded,
                message:
                    AppLocalizations.of(context).errorMessage(viewModel.error),
                color: scheme.error,
              ),
            ],
            if (viewModel.generating) ...[
              const SizedBox(height: 8),
              _PracticeMessage(
                icon: Icons.auto_awesome_rounded,
                message: context.tr('practice-ai-preparing'),
                color: scheme.primary,
                loading: true,
              ),
            ],
            if (recentSessions.isNotEmpty) ...[
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      context.tr('practice-recent-title'),
                      style: Theme.of(context)
                          .textTheme
                          .titleSmall
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                  ),
                  Text(
                    recentSessions.length.toString(),
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                          color: scheme.onSurfaceVariant,
                        ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              for (final session in recentSessions)
                _RecentSessionTile(
                  session: session,
                  onTap: () => widget.onOpenResult(session),
                ),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _configurePractice(DocumentStatus document) async {
    final locale = Localizations.localeOf(context).languageCode;
    final config = await Navigator.of(context).push<PracticeConfig>(
      MaterialPageRoute<PracticeConfig>(
        builder: (_) => PracticeSetupSheet(
          document: document,
          interviewDocument: widget.viewModel.document,
          presentationDocument: widget.viewModel.presentationDocument,
          initialMode: _mode,
          initialLanguage: locale == 'en' ? 'en' : 'vi',
        ),
      ),
    );
    if (config == null || !mounted) return;
    setState(() => _mode = config.mode);
    await widget.onStartPractice(config);
  }

  Future<void> _showDocumentChoices(String kind) async {
    final choice = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                context.tr('practice-source-heading'),
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
              ),
              const SizedBox(height: 5),
              Text(
                context.tr('practice-source-pick-helper'),
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
              ),
              const SizedBox(height: 16),
              _DocumentChoiceTile(
                icon: Icons.folder_open_rounded,
                title: context.tr('practice-source-my-documents'),
                subtitle: context.tr('practice-source-my-documents-helper'),
                onTap: () => Navigator.of(sheetContext).pop('library'),
              ),
              const SizedBox(height: 9),
              _DocumentChoiceTile(
                icon: Icons.upload_file_rounded,
                title: context.tr('practice-source-device'),
                subtitle: context.tr('practice-source-device-helper'),
                onTap: () => Navigator.of(sheetContext).pop('device'),
              ),
            ],
          ),
        ),
      ),
    );
    if (!mounted || choice == null) return;
    if (choice == 'device') {
      await widget.onUploadDocument(kind);
      return;
    }

    final documents = kind == 'PRESENTATION'
        ? widget.viewModel.presentationDocuments
        : widget.viewModel.cvDocuments;
    final selected = await showModalBottomSheet<DocumentStatus>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 0, 4, 12),
              child: Text(
                context.tr('practice-source-my-documents'),
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
              ),
            ),
            if (documents.isEmpty)
              Padding(
                padding: const EdgeInsets.all(16),
                child: Text(context.tr('practice-source-no-documents')),
              ),
            for (final item in documents)
              ListTile(
                leading: const Icon(Icons.picture_as_pdf_outlined),
                title: Text(item.filename,
                    maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: Text(context.tr(item.status == 'READY'
                    ? 'practice-flow-document-ready'
                    : item.status == 'FAILED'
                        ? 'practice-flow-document-failed'
                        : 'practice-flow-document-processing')),
                trailing: item.status == 'READY'
                    ? const Icon(Icons.check_circle_outline_rounded)
                    : null,
                enabled: item.status == 'READY',
                onTap: () => Navigator.of(sheetContext).pop(item),
              ),
          ],
        ),
      ),
    );
    if (selected != null && mounted) {
      widget.viewModel.selectPracticeDocument(selected);
    }
  }
}

class _PracticeSectionHeading extends StatelessWidget {
  const _PracticeSectionHeading({required this.title, required this.subtitle});

  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: Theme.of(context)
                .textTheme
                .titleSmall
                ?.copyWith(fontWeight: FontWeight.w800),
          ),
          if (subtitle.isNotEmpty) ...[
            const SizedBox(height: 3),
            Text(
              subtitle,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
            ),
          ],
        ],
      );
}

class _DocumentChoiceTile extends StatelessWidget {
  const _DocumentChoiceTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.surface,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Ink(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: scheme.outlineVariant),
          ),
          child: Row(
            children: [
              Icon(icon, color: scheme.primary),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        style: Theme.of(context)
                            .textTheme
                            .titleSmall
                            ?.copyWith(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 3),
                    Text(subtitle,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                            )),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right_rounded),
            ],
          ),
        ),
      ),
    );
  }
}

class _PracticeModeOption extends StatelessWidget {
  const _PracticeModeOption({
    required this.mode,
    required this.icon,
    required this.subtitle,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final PracticeMode mode;
  final IconData icon;
  final String subtitle;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final color = selected ? scheme.primary : scheme.outlineVariant;
    final surface = selected
        ? scheme.primaryContainer.withValues(alpha: .3)
        : scheme.surface;
    final title = context.tr(mode == PracticeMode.interview
        ? 'practice-mode-interview-short-title'
        : 'practice-mode-presentation-short-title');

    return Material(
      color: surface,
      borderRadius: BorderRadius.circular(17),
      child: InkWell(
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(17),
        child: Container(
          constraints: const BoxConstraints(minHeight: 82),
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 11),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(17),
            border: Border.all(
              color: color.withValues(alpha: selected ? .78 : .7),
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: scheme.primaryContainer.withValues(alpha: .72),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, size: 19, color: scheme.primary),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                            color: scheme.onSurface,
                          ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                          ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 3),
              if (!selected)
                Icon(
                  enabled
                      ? Icons.arrow_forward_rounded
                      : Icons.hourglass_top_rounded,
                  size: 18,
                  color: scheme.primary,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SourceDocumentCard extends StatelessWidget {
  const _SourceDocumentCard({
    required this.kind,
    required this.document,
    required this.loading,
    required this.uploading,
    required this.onUpload,
    required this.onDelete,
  });

  final String kind;
  final DocumentStatus? document;
  final bool loading;
  final bool uploading;
  final Future<void> Function() onUpload;
  final Future<void> Function()? onDelete;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final isPresentation = kind == 'PRESENTATION';
    final ready = document?.status == 'READY';
    final failed = document?.status == 'FAILED';
    final title = isPresentation
        ? context.tr('practice-source-presentation')
        : context.tr('practice-source-cv');
    final state = ready
        ? context.tr('practice-flow-document-ready')
        : failed
            ? context.tr('practice-flow-document-failed')
            : loading || uploading
                ? context.tr('common-processing')
                : document == null
                    ? context.tr('practice-flow-document-empty')
                    : context.tr('practice-flow-document-processing');
    final stateColor = ready
        ? scheme.primary
        : failed
            ? scheme.error
            : scheme.onSurfaceVariant;

    final displayName = document?.filename ??
        (isPresentation
            ? context.tr('practice-flow-upload-presentation-hint')
            : context.tr('practice-flow-upload-hint'));
    final busy = loading || uploading;

    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outlineVariant.withValues(alpha: .62)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x080F172A),
            blurRadius: 16,
            offset: Offset(0, 5),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: scheme.primaryContainer.withValues(alpha: .72),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(
                  isPresentation
                      ? Icons.slideshow_outlined
                      : Icons.picture_as_pdf_outlined,
                  color: scheme.primary,
                ),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      displayName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                          ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              if (document != null || uploading)
                _DocumentStatusPill(
                  label: busy ? context.tr('common-processing') : state,
                  color: busy ? scheme.onSurfaceVariant : stateColor,
                  loading: busy,
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (document == null)
            SizedBox(
              width: double.infinity,
              height: 44,
              child: FilledButton.tonalIcon(
                onPressed: busy ? null : onUpload,
                icon: const Icon(Icons.upload_file_rounded, size: 18),
                label: Text(context.tr('practice-source-choose')),
              ),
            )
          else
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: busy ? null : onUpload,
                    icon: const Icon(Icons.swap_horiz_rounded, size: 18),
                    label: Text(context.tr('practice-flow-change-document')),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(42),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(13),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                TextButton.icon(
                  key: const ValueKey('practice-delete-document'),
                  onPressed: busy ? null : onDelete,
                  style: TextButton.styleFrom(
                    foregroundColor: scheme.error,
                    minimumSize: const Size(72, 42),
                    padding: const EdgeInsets.symmetric(horizontal: 11),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(13),
                    ),
                  ),
                  icon: const Icon(Icons.delete_outline_rounded, size: 18),
                  label: Text(context.tr('common-delete')),
                ),
              ],
            ),
        ],
      ),
    );
  }
}

class _DocumentStatusPill extends StatelessWidget {
  const _DocumentStatusPill({
    required this.label,
    required this.color,
    this.loading = false,
  });

  final String label;
  final Color color;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .09),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (loading)
            SizedBox.square(
              dimension: 12,
              child: CircularProgressIndicator(
                strokeWidth: 1.7,
                color: color,
              ),
            )
          else
            Icon(
              color == scheme.error
                  ? Icons.error_outline_rounded
                  : Icons.check_circle_rounded,
              size: 13,
              color: color,
            ),
          const SizedBox(width: 5),
          Text(
            label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: color,
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ),
    );
  }
}

class _PracticeMessage extends StatelessWidget {
  const _PracticeMessage({
    required this.icon,
    required this.message,
    required this.color,
    this.loading = false,
  });

  final IconData icon;
  final String message;
  final Color color;
  final bool loading;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          if (loading)
            SizedBox.square(
              dimension: 16,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: color,
              ),
            )
          else
            Icon(icon, size: 17, color: color),
          const SizedBox(width: 7),
          Expanded(
            child: Text(
              message,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: color,
                  ),
            ),
          ),
        ],
      );
}

class _RecentSessionTile extends StatelessWidget {
  const _RecentSessionTile({required this.session, required this.onTap});

  final PracticeSession session;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Material(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(17),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(17),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(17),
              border: Border.all(color: scheme.outlineVariant),
            ),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: scheme.primaryContainer.withValues(alpha: .72),
                    borderRadius: BorderRadius.circular(13),
                  ),
                  child: Icon(Icons.check_rounded,
                      size: 19, color: scheme.primary),
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        session.questionSet.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        context.tr(session.questionSet.mode == 'PRESENTATION'
                            ? 'practice-session-presentation-completed'
                            : 'practice-session-interview-completed'),
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                            ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 6),
                Icon(Icons.chevron_right_rounded,
                    color: scheme.onSurfaceVariant, size: 20),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
