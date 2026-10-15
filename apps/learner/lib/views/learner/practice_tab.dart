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
    required this.onOpenCamera,
    required this.onOpenResult,
    super.key,
  });

  final LearnerViewModel viewModel;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;
  final VoidCallback onOpenProfile;
  final Future<void> Function(PracticeMode mode) onStartPractice;
  final Future<void> Function(String kind) onUploadDocument;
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
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 20),
          children: [
            Text(
              context.tr('nav-practice'),
              style: Theme.of(context)
                  .textTheme
                  .headlineSmall
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 3),
            Text(
              'Luyện phỏng vấn và thuyết trình cùng AI.',
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 14),
            SegmentedButton<PracticeMode>(
              showSelectedIcon: false,
              segments: [
                ButtonSegment(
                  value: PracticeMode.interview,
                  icon: const Icon(Icons.work_outline_rounded, size: 18),
                  label: Text(context.tr(PracticeMode.interview.titleKey())),
                ),
                ButtonSegment(
                  value: PracticeMode.presentation,
                  icon: const Icon(Icons.present_to_all_outlined, size: 18),
                  label: Text(context.tr(PracticeMode.presentation.titleKey())),
                ),
              ],
              selected: {_mode},
              onSelectionChanged: (selection) {
                if (selection.isNotEmpty) {
                  setState(() => _mode = selection.first);
                }
              },
            ),
            const SizedBox(height: 10),
            _SourceDocumentCard(
              kind: kind,
              document: document,
              loading: viewModel.documentsLoading,
              uploading: viewModel.uploading,
              onUpload: () => widget.onUploadDocument(kind),
            ),
            if (viewModel.uploading) ...[
              const SizedBox(height: 8),
              const LinearProgressIndicator(),
            ],
            if (viewModel.error != null) ...[
              const SizedBox(height: 8),
              _PracticeMessage(
                icon: Icons.error_outline_rounded,
                message: viewModel.error!,
                color: scheme.error,
              ),
            ],
            if (viewModel.generating) ...[
              const SizedBox(height: 8),
              _PracticeMessage(
                icon: Icons.auto_awesome_rounded,
                message:
                    'AI đang chuẩn bị câu hỏi. Bạn có thể chờ ngay tại đây.',
                color: scheme.primary,
                loading: true,
              ),
            ],
            if (canResume && current != null) ...[
              const SizedBox(height: 10),
              Row(
                children: [
                  Icon(Icons.play_circle_outline_rounded,
                      size: 17, color: scheme.primary),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Đang làm câu ${current.currentQuestionOrder + 1} / ${current.questionSet.questions.length}',
                      style: Theme.of(context)
                          .textTheme
                          .bodySmall
                          ?.copyWith(color: scheme.onSurfaceVariant),
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 12),
            SizedBox(
              height: 50,
              child: FilledButton.icon(
                onPressed: viewModel.generating || viewModel.uploading
                    ? null
                    : canResume
                        ? widget.onOpenCamera
                        : ready
                            ? () => widget.onStartPractice(_mode)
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
                      ? 'Tiếp tục buổi luyện'
                      : ready
                          ? 'Bắt đầu luyện'
                          : _mode == PracticeMode.presentation
                              ? 'Tải PDF slide để bắt đầu'
                              : 'Tải CV để bắt đầu',
                ),
              ),
            ),
            if (recentSessions.isNotEmpty) ...[
              const SizedBox(height: 18),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Buổi luyện gần đây',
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

class _SourceDocumentCard extends StatelessWidget {
  const _SourceDocumentCard({
    required this.kind,
    required this.document,
    required this.loading,
    required this.uploading,
    required this.onUpload,
  });

  final String kind;
  final DocumentStatus? document;
  final bool loading;
  final bool uploading;
  final Future<void> Function() onUpload;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final isPresentation = kind == 'PRESENTATION';
    final ready = document?.status == 'READY';
    final failed = document?.status == 'FAILED';
    final state = ready
        ? 'Sẵn sàng'
        : failed
            ? 'Tải lại tài liệu'
            : loading
                ? 'Đang tải…'
                : document == null
                    ? 'Chưa có tài liệu'
                    : 'Đang xử lý';
    final stateColor = ready
        ? const Color(0xFF047857)
        : failed
            ? scheme.error
            : scheme.onSurfaceVariant;
    final subtitle =
        document == null ? state : '${document!.filename} · $state';

    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(10, 7, 4, 7),
        child: Row(
          children: [
            Icon(Icons.picture_as_pdf_outlined,
                color: scheme.primary, size: 21),
            const SizedBox(width: 9),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isPresentation ? 'PDF thuyết trình' : 'CV phỏng vấn',
                    style: Theme.of(context)
                        .textTheme
                        .labelLarge
                        ?.copyWith(fontWeight: FontWeight.w700),
                  ),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: ready ? stateColor : scheme.onSurfaceVariant,
                        ),
                  ),
                ],
              ),
            ),
            TextButton.icon(
              onPressed: uploading ? null : onUpload,
              icon: uploading
                  ? const SizedBox.square(
                      dimension: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.swap_horiz_rounded, size: 17),
              label: Text(document == null ? 'Tải lên' : 'Đổi'),
            ),
          ],
        ),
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
  Widget build(BuildContext context) => Card.outlined(
        child: ListTile(
          dense: true,
          contentPadding: const EdgeInsets.symmetric(horizontal: 12),
          leading: const Icon(Icons.check_circle_outline_rounded),
          title: Text(
            session.questionSet.title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          subtitle: Text(
            session.questionSet.mode == 'PRESENTATION'
                ? 'Thuyết trình · Đã hoàn thành'
                : 'Phỏng vấn · Đã hoàn thành',
          ),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: onTap,
        ),
      );
}
