import 'dart:async';

import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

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
    final dark = Theme.of(context).brightness == Brightness.dark;
    final topPad = MediaQuery.paddingOf(context).top;
    final canStart = document?.status == 'READY' &&
        !viewModel.generating &&
        !viewModel.uploading;

    return RefreshIndicator(
      onRefresh: () async => Future.wait([
        viewModel.loadHistory(),
        viewModel.loadDocuments(),
      ]),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.only(
          bottom: AppUi.bottomContentPadding(context),
        ),
        children: [
          Container(
            padding: EdgeInsets.fromLTRB(20, topPad + 16, 20, 20),
            decoration: BoxDecoration(
              color: scheme.surface,
              borderRadius:
                  const BorderRadius.vertical(bottom: Radius.circular(24)),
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
                  context.tr('practice-flow-title'),
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontFamily:
                            'packages/interview_mobile_ui/SpaceGrotesk',
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                        height: 1.12,
                        letterSpacing: -.35,
                      ),
                ),
                const SizedBox(height: 16),
                Text(
                  context.tr('practice-choose-format'),
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: scheme.onSurfaceVariant,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                      ),
                ),
                const SizedBox(height: 10),
                LayoutBuilder(builder: (context, constraints) {
                  final stacked = constraints.maxWidth < 310 ||
                      MediaQuery.textScalerOf(context).scale(14) > 17;
                  final options = [
                    _PracticeModeOption(
                      mode: PracticeMode.interview,
                      icon: Icons.mic_none_rounded,
                      selectedIcon: Icons.mic_rounded,
                      subtitle: context.tr('practice-mode-interview-short'),
                      selected: _mode == PracticeMode.interview,
                      enabled: !viewModel.generating && !viewModel.uploading,
                      onTap: () =>
                          setState(() => _mode = PracticeMode.interview),
                    ),
                    _PracticeModeOption(
                      mode: PracticeMode.presentation,
                      icon: Icons.co_present_outlined,
                      selectedIcon: Icons.co_present_rounded,
                      subtitle: context.tr('practice-mode-presentation-short'),
                      selected: _mode == PracticeMode.presentation,
                      enabled: !viewModel.generating && !viewModel.uploading,
                      onTap: () =>
                          setState(() => _mode = PracticeMode.presentation),
                    ),
                  ];
                  return stacked
                      ? Column(children: [
                          options[0],
                          const SizedBox(height: 10),
                          options[1]
                        ])
                      : IntrinsicHeight(
                          child: Row(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Expanded(child: options[0]),
                                const SizedBox(width: 10),
                                Expanded(child: options[1])
                              ]));
                }),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.only(left: 4, bottom: 8),
                  child: Text(
                    context.tr('practice-source-heading'),
                    style: Theme.of(context).textTheme.labelLarge?.copyWith(
                          color: scheme.onSurfaceVariant,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                        ),
                  ),
                ),
                _PracticeWorkspaceCard(
                  kind: kind,
                  document: document,
                  loading: viewModel.documentsLoading,
                  uploading: viewModel.uploading,
                  canStart: canStart,
                  onUpload: () => _showDocumentChoices(kind),
                  onDelete: document == null
                      ? null
                      : () => widget.onDeleteDocument(document),
                  onStart: canStart && document != null
                      ? () => unawaited(_configurePractice(document))
                      : null,
                ),
                if (viewModel.error != null) ...[
                  const SizedBox(height: 10),
                  _PracticeMessage(
                    icon: Icons.error_outline_rounded,
                    message: AppLocalizations.of(context)
                        .errorMessage(viewModel.error),
                    color: scheme.error,
                  ),
                ],
                if (viewModel.generating) ...[
                  const SizedBox(height: 10),
                  _PracticeMessage(
                    icon: Icons.auto_awesome_rounded,
                    message: context.tr('practice-ai-preparing'),
                    color: scheme.primary,
                    loading: true,
                  ),
                ],
                if (recentSessions.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  Padding(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 4),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            context.tr('practice-recent-title'),
                            style: Theme.of(context)
                                .textTheme
                                .labelLarge
                                ?.copyWith(
                                  color: scheme.onSurfaceVariant,
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                ),
                          ),
                        ),
                        Text(
                          recentSessions.length.toString(),
                          style: TextStyle(
                            fontFamily: AppUi.dataFontFamily,
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  AppSurfaceCard(
                    padding: EdgeInsets.zero,
                    radius: 16,
                    child: Column(
                      children: [
                        for (var i = 0; i < recentSessions.length; i++) ...[
                          if (i > 0)
                            Divider(
                              height: 1,
                              indent: 62,
                              endIndent: 16,
                              color: dark
                                  ? scheme.outlineVariant.withValues(alpha: .35)
                                  : const Color(0xFFEEF2F6),
                            ),
                          _RecentSessionRow(
                            session: recentSessions[i],
                            onTap: () =>
                                widget.onOpenResult(recentSessions[i]),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Material(
      color: scheme.surface,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Ink(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: dark
                  ? scheme.outlineVariant.withValues(alpha: .4)
                  : const Color(0xFFE6ECF2),
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: dark
                      ? scheme.surfaceContainerHigh
                      : const Color(0xFFF3F5F9),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: scheme.onSurface, size: 20),
              ),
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
                    const SizedBox(height: 2),
                    Text(subtitle,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                            )),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded,
                  color: scheme.onSurfaceVariant),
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
    required this.selectedIcon,
    required this.subtitle,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final PracticeMode mode;
  final IconData icon;
  final IconData selectedIcon;
  final String subtitle;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final surface = selected
        ? (dark
            ? scheme.primaryContainer.withValues(alpha: .32)
            : const Color(0xFFF2F6FF))
        : (dark ? scheme.surfaceContainerLow : const Color(0xFFF7F9FC));
    final borderColor = selected
        ? scheme.primary
        : (dark
            ? scheme.outlineVariant.withValues(alpha: .35)
            : const Color(0xFFE6ECF2));
    final title = context.tr(mode == PracticeMode.interview
        ? 'practice-mode-interview-short-title'
        : 'practice-mode-presentation-short-title');

    return AnimatedContainer(
      duration: AppMotion.duration(context, 160),
      curve: Curves.easeOutCubic,
      decoration: BoxDecoration(
        color: surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: borderColor,
          width: selected ? 1.5 : 1,
        ),
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: enabled ? onTap : null,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: selected
                            ? scheme.primary
                            : (dark
                                ? scheme.surfaceContainerHigh
                                : const Color(0xFFEEF2F7)),
                        borderRadius: BorderRadius.circular(11),
                      ),
                      child: Icon(
                        selected ? selectedIcon : icon,
                        size: 20,
                        color: selected
                            ? scheme.onPrimary
                            : scheme.onSurfaceVariant,
                      ),
                    ),
                    if (selected)
                      Container(
                        width: 20,
                        height: 20,
                        decoration: BoxDecoration(
                          color: scheme.primary,
                          shape: BoxShape.circle,
                        ),
                        child: Icon(Icons.check_rounded,
                            size: 13, color: scheme.onPrimary),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  title,
                  maxLines: 2,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        color: scheme.onSurface,
                      ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  maxLines: 2,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: scheme.onSurfaceVariant,
                        fontSize: 12.5,
                        height: 1.3,
                      ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PracticeWorkspaceCard extends StatelessWidget {
  const _PracticeWorkspaceCard({
    required this.kind,
    required this.document,
    required this.loading,
    required this.uploading,
    required this.canStart,
    required this.onUpload,
    required this.onDelete,
    required this.onStart,
  });

  final String kind;
  final DocumentStatus? document;
  final bool loading;
  final bool uploading;
  final bool canStart;
  final Future<void> Function() onUpload;
  final Future<void> Function()? onDelete;
  final VoidCallback? onStart;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final isPresentation = kind == 'PRESENTATION';
    final ready = document?.status == 'READY';
    final failed = document?.status == 'FAILED';
    final busy = loading || uploading;

    final title = isPresentation
        ? context.tr('practice-source-presentation')
        : context.tr('practice-source-cv');
    final state = ready
        ? context.tr('practice-flow-document-ready')
        : failed
            ? context.tr('practice-flow-document-failed')
            : busy
                ? context.tr('common-processing')
                : document == null
                    ? context.tr('practice-flow-document-empty')
                    : context.tr('practice-flow-document-processing');
    final stateColor = ready
        ? const Color(0xFF15803D)
        : failed
            ? scheme.error
            : const Color(0xFFB45309);
    final hintText = isPresentation
        ? context.tr('practice-flow-upload-presentation-hint')
        : context.tr('practice-flow-upload-hint');

    return AppSurfaceCard(
      padding: const EdgeInsets.all(16),
      radius: 18,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: (document == null && !busy) ? onUpload : null,
            borderRadius: BorderRadius.circular(12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: dark
                        ? scheme.surfaceContainerHigh
                        : const Color(0xFFF3F5F9),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(
                    isPresentation
                        ? Icons.slideshow_outlined
                        : Icons.description_outlined,
                    color: dark ? scheme.onSurface : const Color(0xFF1E293B),
                    size: 22,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        document?.filename ?? title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w700,
                              fontSize: 15,
                            ),
                      ),
                      const SizedBox(height: 3),
                      if (document == null && !busy)
                        Text(
                          hintText,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style:
                              Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: scheme.onSurfaceVariant,
                                    fontSize: 12.5,
                                    height: 1.35,
                                  ),
                        )
                      else
                        Row(
                          children: [
                            if (busy)
                              SizedBox.square(
                                dimension: 11,
                                child: CircularProgressIndicator(
                                  strokeWidth: 1.7,
                                  color: scheme.primary,
                                ),
                              )
                            else
                              Container(
                                width: 7,
                                height: 7,
                                decoration: BoxDecoration(
                                  color: stateColor,
                                  shape: BoxShape.circle,
                                ),
                              ),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                busy ? context.tr('common-processing') : state,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: Theme.of(context)
                                    .textTheme
                                    .bodySmall
                                    ?.copyWith(
                                      color: busy
                                          ? scheme.onSurfaceVariant
                                          : stateColor,
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w600,
                                    ),
                              ),
                            ),
                          ],
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          if (document == null)
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: busy ? null : onUpload,
                icon: const Icon(Icons.upload_file_rounded, size: 18),
                label: Text(context.tr('practice-source-choose')),
                style: OutlinedButton.styleFrom(
                  foregroundColor: scheme.primary,
                  backgroundColor: dark
                      ? scheme.primaryContainer.withValues(alpha: .22)
                      : const Color(0xFFF2F6FF),
                  side: BorderSide(
                    color: scheme.primary.withValues(alpha: .25),
                  ),
                  minimumSize: const Size.fromHeight(44),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
              ),
            )
          else
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: busy ? null : onUpload,
                    icon: const Icon(Icons.swap_horiz_rounded, size: 17),
                    label: Text(context.tr('practice-flow-change-document')),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: scheme.onSurface,
                      side: BorderSide(
                        color: dark
                            ? scheme.outlineVariant
                            : const Color(0xFFE2E8F0),
                      ),
                      minimumSize: const Size.fromHeight(42),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(11),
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
                    minimumSize: const Size(68, 42),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(11),
                    ),
                  ),
                  icon: const Icon(Icons.delete_outline_rounded, size: 18),
                  label: Text(context.tr('common-delete')),
                ),
              ],
            ),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 14),
            child: Divider(
              height: 1,
              color: dark
                  ? scheme.outlineVariant.withValues(alpha: .35)
                  : const Color(0xFFEEF2F6),
            ),
          ),
          FilledButton(
            onPressed: onStart,
            style: FilledButton.styleFrom(
              elevation: 0,
              minimumSize: const Size.fromHeight(50),
              disabledBackgroundColor: dark
                  ? scheme.surfaceContainerHighest
                  : const Color(0xFFEEF2F6),
              disabledForegroundColor: scheme.onSurfaceVariant,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: Text(
              context.tr('practice-start-button'),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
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

class _RecentSessionRow extends StatelessWidget {
  const _RecentSessionRow({required this.session, required this.onTap});

  final PracticeSession session;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final isPresentation = session.questionSet.mode == 'PRESENTATION';
    final score = session.evaluation?.score;

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: dark
                    ? scheme.surfaceContainerHigh
                    : const Color(0xFFF3F5F9),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(
                isPresentation
                    ? Icons.co_present_outlined
                    : Icons.mic_none_rounded,
                size: 19,
                color: dark ? scheme.onSurface : const Color(0xFF1E293B),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    session.questionSet.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                          height: 1.25,
                        ),
                  ),
                  const SizedBox(height: 3),
                  Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: context.tr(isPresentation
                              ? 'practice-session-presentation-completed'
                              : 'practice-session-interview-completed'),
                        ),
                        if (score != null)
                          TextSpan(
                            text: '  ·  ${score.round()}/100',
                            style: TextStyle(
                              fontFamily: AppUi.dataFontFamily,
                              fontWeight: FontWeight.w700,
                              color: scheme.onSurface,
                            ),
                          ),
                      ],
                    ),
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: scheme.onSurfaceVariant,
                          fontSize: 12.5,
                        ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 6),
            Icon(Icons.chevron_right_rounded,
                color: scheme.onSurfaceVariant.withValues(alpha: .7), size: 19),
          ],
        ),
      ),
    );
  }
}
