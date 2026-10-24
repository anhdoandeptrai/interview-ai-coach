import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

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
    required this.onOpenCamera,
    required this.onOpenResult,
    super.key,
  });

  final LearnerViewModel viewModel;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;
  final VoidCallback onOpenProfile;
  final Future<void> Function(
          PracticeMode mode, int questionCount, int durationSeconds)
      onStartPractice;
  final Future<void> Function(String kind) onUploadDocument;
  final Future<void> Function(DocumentStatus document) onDeleteDocument;
  final Future<void> Function() onOpenCamera;
  final Future<void> Function(PracticeSession session) onOpenResult;

  @override
  State<PracticeTab> createState() => _PracticeTabState();
}

class _PracticeTabState extends State<PracticeTab> {
  late PracticeMode _mode;

  @override
  void initState() {
    super.initState();
    final active = widget.viewModel.practiceSession;
    _mode = active?.questionSet.mode == 'PRESENTATION'
        ? PracticeMode.presentation
        : PracticeMode.interview;
  }

  @override
  void didUpdateWidget(covariant PracticeTab oldWidget) {
    super.didUpdateWidget(oldWidget);
    final active = widget.viewModel.practiceSession;
    if (active?.status == 'IN_PROGRESS') {
      _mode = active!.questionSet.mode == 'PRESENTATION'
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
    final ready = document?.status == 'READY';
    final current = viewModel.practiceSession;
    final hasQuestions = current?.questionSet.questions.isNotEmpty == true;
    final canResume = current?.status == 'IN_PROGRESS' && hasQuestions;
    final recentSessions = viewModel.history
        .where((item) => item.status == 'COMPLETED')
        .take(2)
        .toList();
    final scheme = Theme.of(context).colorScheme;

    return SafeArea(
      child: RefreshIndicator(
        onRefresh: () async => Future.wait([
          viewModel.loadHistory(),
          viewModel.loadDocuments(),
        ]),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
          children: [
            Text(
              context.tr('practice-flow-title'),
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontFamily: 'SpaceGrotesk',
                    fontSize: 24,
                    fontWeight: FontWeight.w800,
                    height: 1.12,
                  ),
            ),
            const SizedBox(height: 4),
            Text(
              context.tr('practice-flow-description'),
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: scheme.onSurfaceVariant,
                    height: 1.3,
                  ),
            ),
            const SizedBox(height: 15),
            _ActivePracticeCard(canResume: canResume, current: current),
            const SizedBox(height: 15),
            _PracticeSectionHeading(
              title: context.tr('practice-choose-format'),
              subtitle: context.tr('practice-mode-helper'),
            ),
            const SizedBox(height: 9),
            Row(
              children: [
                Expanded(
                  child: _PracticeModeOption(
                    mode: PracticeMode.interview,
                    selected: _mode == PracticeMode.interview,
                    icon: Icons.mic_none_rounded,
                    subtitle: context.tr('practice-mode-interview-short'),
                    onTap: () => setState(() => _mode = PracticeMode.interview),
                  ),
                ),
                const SizedBox(width: 9),
                Expanded(
                  child: _PracticeModeOption(
                    mode: PracticeMode.presentation,
                    selected: _mode == PracticeMode.presentation,
                    icon: Icons.co_present_outlined,
                    subtitle: context.tr('practice-mode-presentation-short'),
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
            const SizedBox(height: 9),
            _SourceDocumentCard(
              kind: kind,
              document: document,
              loading: viewModel.documentsLoading,
              uploading: viewModel.uploading,
              onUpload: () => widget.onUploadDocument(kind),
              onDelete: document == null
                  ? null
                  : () => widget.onDeleteDocument(document),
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
            const SizedBox(height: 12),
            SizedBox(
              height: 52,
              child: FilledButton.icon(
                onPressed: viewModel.generating || viewModel.uploading
                    ? null
                    : canResume
                        ? widget.onOpenCamera
                        : ready
                            ? () => widget.onStartPractice(_mode, 5, 15 * 60)
                            : () => widget.onUploadDocument(kind),
                icon: Icon(
                  canResume
                      ? Icons.play_arrow_rounded
                      : ready
                          ? Icons.auto_awesome_rounded
                          : Icons.upload_file_rounded,
                ),
                label: Text(
                  canResume
                      ? context.tr('practice-resume-session')
                      : ready
                          ? context.tr('practice-start-session')
                          : _mode == PracticeMode.presentation
                              ? context.tr('practice-upload-presentation')
                              : context.tr('practice-upload-cv'),
                ),
              ),
            ),
            if (recentSessions.isNotEmpty) ...[
              const SizedBox(height: 18),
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
              const SizedBox(height: 6),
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
          const SizedBox(height: 2),
          Text(
            subtitle,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
          ),
        ],
      );
}

class _ActivePracticeCard extends StatelessWidget {
  const _ActivePracticeCard({required this.canResume, required this.current});

  final bool canResume;
  final PracticeSession? current;

  @override
  Widget build(BuildContext context) {
    final total = current?.questionSet.questions.length ?? 0;
    final completed = current?.currentQuestionOrder ?? 0;
    final progress =
        total == 0 ? 0.0 : (completed / total).clamp(0.0, 1.0).toDouble();

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF1E40AF), Color(0xFF2563EB)],
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x191E40AF),
            blurRadius: 16,
            offset: Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: .14),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(
                  canResume ? Icons.play_arrow_rounded : Icons.auto_awesome,
                  color: Colors.white,
                  size: 23,
                ),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.tr(canResume
                          ? 'practice-progress-title'
                          : 'practice-room-title'),
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      canResume && current != null
                          ? context.tr('practice-resume-progress', {
                              'current':
                                  (current?.currentQuestionOrder ?? 0) + 1,
                              'total': total,
                            })
                          : context.tr('practice-room-description'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: Colors.white.withValues(alpha: .82),
                          ),
                    ),
                  ],
                ),
              ),
              if (canResume)
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: .14),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    context.tr('practice-live-label'),
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                ),
            ],
          ),
          if (canResume) ...[
            const SizedBox(height: 13),
            ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: LinearProgressIndicator(
                value: progress,
                minHeight: 5,
                backgroundColor: Colors.white.withValues(alpha: .24),
                valueColor: const AlwaysStoppedAnimation<Color>(Colors.white),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _PracticeModeOption extends StatelessWidget {
  const _PracticeModeOption({
    required this.mode,
    required this.selected,
    required this.icon,
    required this.subtitle,
    required this.onTap,
  });

  final PracticeMode mode;
  final bool selected;
  final IconData icon;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: selected
          ? scheme.primaryContainer.withValues(alpha: .72)
          : scheme.surface,
      borderRadius: BorderRadius.circular(17),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(17),
        child: Container(
          constraints: const BoxConstraints(minHeight: 84),
          padding: const EdgeInsets.fromLTRB(12, 11, 10, 11),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(17),
            border: Border.all(
              color: selected ? scheme.primary : scheme.outlineVariant,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: selected ? scheme.primary : scheme.surfaceContainerLow,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon,
                    size: 19,
                    color: selected ? scheme.onPrimary : scheme.primary),
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.tr(mode == PracticeMode.interview
                          ? 'practice-mode-interview-short-title'
                          : 'practice-mode-presentation-short-title'),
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
              if (selected) ...[
                const SizedBox(width: 5),
                Icon(Icons.check_circle_rounded,
                    size: 18, color: scheme.primary),
              ],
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
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(19),
        border: Border.all(color: scheme.outlineVariant),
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
                label: Text(context.tr('practice-flow-select-document')),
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
                Tooltip(
                  message: context.tr('common-delete'),
                  child: IconButton.filledTonal(
                    onPressed: busy ? null : onDelete,
                    style: IconButton.styleFrom(
                      foregroundColor: scheme.error,
                      backgroundColor:
                          scheme.errorContainer.withValues(alpha: .5),
                      minimumSize: const Size(44, 44),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(13),
                      ),
                    ),
                    icon: const Icon(Icons.delete_outline_rounded, size: 19),
                  ),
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
