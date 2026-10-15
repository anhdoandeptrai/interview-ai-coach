import 'dart:async';

import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class PracticeResultPage extends StatefulWidget {
  const PracticeResultPage({
    required this.viewModel,
    required this.session,
    super.key,
  });

  final LearnerViewModel viewModel;
  final PracticeSession session;

  @override
  State<PracticeResultPage> createState() => _PracticeResultPageState();
}

class _PracticeResultPageState extends State<PracticeResultPage> {
  Timer? _poller;
  final TextEditingController _chatController = TextEditingController();
  bool _refreshing = false;

  @override
  void initState() {
    super.initState();
    unawaited(_refresh());
    unawaited(_loadChat());
    _startPolling();
  }

  void _startPolling() {
    _poller?.cancel();
    _poller = Timer.periodic(const Duration(seconds: 2), (_) {
      unawaited(_refresh());
    });
  }

  Future<void> _loadChat() async {
    try {
      await widget.viewModel.loadPracticeChat(widget.session.id);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Chưa tải được lịch sử hỏi đáp. Hãy thử tải lại.'),
        ));
      }
    }
  }

  Future<void> _sendChatMessage() async {
    final message = _chatController.text.trim();
    if (message.isEmpty || widget.viewModel.practiceChatSending) return;
    try {
      await widget.viewModel
          .sendPracticeChatMessage(widget.session.id, message);
      _chatController.clear();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Chưa gửi được câu hỏi. Bạn có thể thử lại.'),
        ));
      }
    }
  }

  Future<void> _deleteChat() async {
    final accepted = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: const Text('Xóa lịch sử hỏi đáp?'),
            content: const Text(
                'Tin nhắn của buổi luyện này sẽ bị xóa khỏi tài khoản của bạn.'),
            actions: [
              TextButton(
                  onPressed: () => Navigator.of(dialogContext).pop(false),
                  child: const Text('Hủy')),
              FilledButton(
                  onPressed: () => Navigator.of(dialogContext).pop(true),
                  child: const Text('Xóa')),
            ],
          ),
        ) ??
        false;
    if (!accepted) return;
    try {
      await widget.viewModel.deletePracticeChat(widget.session.id);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('Không thể xóa lịch sử hỏi đáp.'),
        ));
      }
    }
  }

  Future<void> _refresh() async {
    if (_refreshing) return;
    _refreshing = true;
    try {
      await widget.viewModel.refreshPracticeStatus();
      await widget.viewModel.refreshMediaStatus();
      final current = widget.viewModel.practiceSession;
      if (current?.evaluation?.status == 'SUCCEEDED' ||
          current?.evaluation?.status == 'FAILED') {
        _poller?.cancel();
      }
      if (mounted) setState(() {});
    } finally {
      _refreshing = false;
    }
  }

  Future<void> _retryEvaluation() async {
    _startPolling();
    await widget.viewModel.retryEvaluation();
  }

  @override
  Widget build(BuildContext context) => DefaultTabController(
        length: 3,
        child: AnimatedBuilder(
          animation: widget.viewModel,
          builder: (context, _) {
            final session = widget.viewModel.practiceSession ?? widget.session;
            final evaluation = session.evaluation;
            final ready = evaluation?.status == 'SUCCEEDED';
            final failed = evaluation?.status == 'FAILED';
            return Scaffold(
              appBar: AppBar(
                title: Text(context.tr('practice-result-title')),
                actions: [
                  IconButton(
                    tooltip: context.tr('common-retry'),
                    onPressed:
                        widget.viewModel.evaluating ? null : () => _refresh(),
                    icon: const Icon(Icons.refresh_rounded),
                  ),
                ],
                bottom: const TabBar(
                  tabs: [
                    Tab(text: 'Tổng quan'),
                    Tab(text: 'Chi tiết'),
                    Tab(text: 'Hỏi AI'),
                  ],
                ),
              ),
              body: TabBarView(
                children: [
                  _buildOverview(
                    context,
                    ready: ready,
                    failed: failed,
                    evaluation: evaluation,
                  ),
                  _buildDetails(
                    context,
                    session: session,
                    evaluation: evaluation,
                  ),
                  _buildChat(context, session: session),
                ],
              ),
            );
          },
        ),
      );

  Widget _buildOverview(
    BuildContext context, {
    required bool ready,
    required bool failed,
    required PracticeEvaluation? evaluation,
  }) =>
      RefreshIndicator(
        onRefresh: _refresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: AppUi.pagePadding,
          children: [
            _ResultHero(
              ready: ready,
              failed: failed,
              score: evaluation?.score,
            ),
            if (!ready) ...[
              const SizedBox(height: 10),
              _ProcessingCard(
                failed: failed,
                onRetry: failed || evaluation == null ? _retryEvaluation : null,
              ),
            ],
            if (ready && evaluation?.summary?.isNotEmpty == true) ...[
              const SizedBox(height: 10),
              Card.outlined(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    evaluation!.summary!,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                ),
              ),
            ],
            if (ready) ...[
              const SizedBox(height: 10),
              _CoachingCard(insight: widget.viewModel.coachingInsight),
            ],
            if (widget.viewModel.error != null) ...[
              const SizedBox(height: 8),
              Text(
                widget.viewModel.error!,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ],
            const SizedBox(height: 12),
            SizedBox(
              height: 48,
              child: FilledButton(
                onPressed: () => Navigator.of(context).pop(),
                child: Text(context.tr('practice-result-back-to-practice')),
              ),
            ),
          ],
        ),
      );

  Widget _buildDetails(
    BuildContext context, {
    required PracticeSession session,
    required PracticeEvaluation? evaluation,
  }) =>
      RefreshIndicator(
        onRefresh: _refresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: AppUi.pagePadding,
          children: [
            if (evaluation?.breakdown.isNotEmpty == true)
              _BreakdownCard(dimensions: evaluation!.breakdown),
            if (evaluation?.scoreComposition != null) ...[
              const SizedBox(height: 10),
              _CompositionCard(
                composition: evaluation!.scoreComposition!,
                confidence: evaluation.confidence,
              ),
            ],
            const SizedBox(height: 10),
            _MediaStatusCard(
              captures: widget.viewModel.mediaCaptures,
              coaching: widget.viewModel.coachingInsight,
            ),
            if (session.coachingSummary?.facialExpressions != null) ...[
              const SizedBox(height: 10),
              _FacialExpressionSummaryCard(
                summary: session.coachingSummary!.facialExpressions!,
              ),
            ],
          ],
        ),
      );

  Widget _buildChat(BuildContext context, {required PracticeSession session}) =>
      RefreshIndicator(
        onRefresh: _loadChat,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: AppUi.pagePadding,
          children: [
            if (session.status == 'COMPLETED')
              _PracticeChatCard(
                messages: widget.viewModel.practiceChatMessages,
                loading: widget.viewModel.practiceChatLoading,
                sending: widget.viewModel.practiceChatSending,
                controller: _chatController,
                onSend: _sendChatMessage,
                onDelete: _deleteChat,
              )
            else
              const Text('Hoàn thành buổi luyện để hỏi AI về kết quả.'),
          ],
        ),
      );

  @override
  void dispose() {
    _poller?.cancel();
    _chatController.dispose();
    super.dispose();
  }
}

class _PracticeChatCard extends StatelessWidget {
  const _PracticeChatCard({
    required this.messages,
    required this.loading,
    required this.sending,
    required this.controller,
    required this.onSend,
    required this.onDelete,
  });

  final List<PracticeChatMessage> messages;
  final bool loading;
  final bool sending;
  final TextEditingController controller;
  final VoidCallback onSend;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.forum_outlined, color: scheme.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Text('Hỏi đáp sau buổi luyện',
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w800)),
                ),
                IconButton(
                  tooltip: 'Xóa lịch sử hỏi đáp',
                  onPressed: messages.isEmpty ? null : onDelete,
                  icon: const Icon(Icons.delete_outline_rounded),
                ),
              ],
            ),
            Text(
              'Hỏi về điểm số hoặc cách cải thiện. Lịch sử được lưu theo buổi luyện; lựa chọn Gemini nằm trong cài đặt hồ sơ.',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
            ),
            const SizedBox(height: 12),
            if (loading)
              const Center(
                  child: Padding(
                padding: EdgeInsets.all(20),
                child: CircularProgressIndicator(),
              ))
            else if (messages.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 18),
                child: Text('Ví dụ: “Tôi nên cải thiện câu trả lời nào trước?”',
                    style: Theme.of(context).textTheme.bodyMedium),
              )
            else
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 300),
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: messages.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final message = messages[index];
                    final isUser = message.role == 'user';
                    return Align(
                      alignment:
                          isUser ? Alignment.centerRight : Alignment.centerLeft,
                      child: Semantics(
                        label: isUser ? 'Bạn' : 'Trợ lý luyện tập',
                        child: Container(
                          constraints: const BoxConstraints(maxWidth: 560),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: isUser
                                ? scheme.primaryContainer
                                : scheme.surfaceContainerHighest,
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Text(message.text),
                        ),
                      ),
                    );
                  },
                ),
              ),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              minLines: 1,
              maxLines: 3,
              maxLength: 3000,
              textInputAction: TextInputAction.send,
              onSubmitted: (_) => onSend(),
              decoration: InputDecoration(
                labelText: 'Nhập câu hỏi',
                border: const OutlineInputBorder(),
                suffixIcon: IconButton(
                  tooltip: 'Gửi câu hỏi',
                  onPressed: sending ? null : onSend,
                  icon: sending
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.send_rounded),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ResultHero extends StatelessWidget {
  const _ResultHero({required this.ready, required this.failed, this.score});

  final bool ready;
  final bool failed;
  final int? score;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final color = failed
        ? scheme.error
        : ready
            ? scheme.primary
            : scheme.tertiary;
    final progress =
        score == null ? null : score!.clamp(0, 100).toDouble() / 100;
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    decoration: BoxDecoration(
                      color: color.withValues(alpha: .1),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          failed
                              ? Icons.error_outline_rounded
                              : ready
                                  ? Icons.verified_rounded
                                  : Icons.hourglass_top_rounded,
                          size: 15,
                          color: color,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          context.tr(failed
                              ? 'practice-result-failed'
                              : ready
                                  ? 'practice-result-ready'
                                  : 'practice-result-processing'),
                          style: Theme.of(context)
                              .textTheme
                              .labelSmall
                              ?.copyWith(
                                  color: color, fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    context.tr('practice-result-title'),
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 16),
            SizedBox(
              width: 84,
              height: 84,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  CircularProgressIndicator(
                    value: progress,
                    strokeWidth: 7,
                    backgroundColor: scheme.surfaceContainerHighest,
                    color: color,
                    strokeCap: StrokeCap.round,
                  ),
                  if (score != null)
                    Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '$score',
                          style: Theme.of(context)
                              .textTheme
                              .headlineMedium
                              ?.copyWith(
                                  color: color, fontWeight: FontWeight.w800),
                        ),
                        Text(
                          '/100',
                          style: Theme.of(context)
                              .textTheme
                              .labelSmall
                              ?.copyWith(color: scheme.onSurfaceVariant),
                        ),
                      ],
                    )
                  else
                    Icon(
                      failed
                          ? Icons.error_outline_rounded
                          : Icons.hourglass_top_rounded,
                      color: color,
                      size: 28,
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProcessingCard extends StatelessWidget {
  const _ProcessingCard({required this.failed, required this.onRetry});

  final bool failed;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Card.outlined(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (!failed) const LinearProgressIndicator(),
              if (!failed) const SizedBox(height: 14),
              Text(
                context.tr(failed
                    ? 'practice-result-failed-description'
                    : 'practice-result-processing-description'),
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              if (onRetry != null) ...[
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: onRetry,
                  icon: const Icon(Icons.refresh_rounded),
                  label: Text(context.tr('common-retry')),
                ),
              ],
            ],
          ),
        ),
      );
}

class _BreakdownCard extends StatelessWidget {
  const _BreakdownCard({required this.dimensions});

  final List<ScoreDimension> dimensions;

  @override
  Widget build(BuildContext context) => Card.outlined(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(context.tr('practice-result-breakdown'),
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              ...dimensions.map((dimension) => Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(child: Text(dimension.label)),
                            Text('${dimension.score}/100',
                                style: const TextStyle(
                                    fontWeight: FontWeight.w800)),
                          ],
                        ),
                        const SizedBox(height: 5),
                        LinearProgressIndicator(value: dimension.score / 100),
                        if (dimension.evidence.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(dimension.evidence,
                              style: Theme.of(context).textTheme.bodySmall),
                        ],
                      ],
                    ),
                  )),
            ],
          ),
        ),
      );
}

class _CoachingCard extends StatelessWidget {
  const _CoachingCard({required this.insight});

  final CoachingInsight? insight;

  @override
  Widget build(BuildContext context) {
    if (insight == null) return const SizedBox.shrink();
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(context.tr('practice-result-coaching'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            if (insight!.strengths.isNotEmpty) ...[
              const SizedBox(height: 10),
              _BulletList(
                  title: context.tr('practice-result-strengths'),
                  items: insight!.strengths),
            ],
            if (insight!.focusAreas.isNotEmpty) ...[
              const SizedBox(height: 12),
              _BulletList(
                  title: context.tr('practice-result-focus-areas'),
                  items: insight!.focusAreas),
            ],
          ],
        ),
      ),
    );
  }
}

class _CompositionCard extends StatelessWidget {
  const _CompositionCard({required this.composition, this.confidence});

  final Map<String, dynamic> composition;
  final double? confidence;

  @override
  Widget build(BuildContext context) {
    final contentWeight = composition['contentWeight'] ?? 0;
    final deliveryWeight = composition['deliveryWeight'] ?? 0;
    final targetContentWeight = composition['targetContentWeight'];
    final targetDeliveryWeight = composition['targetDeliveryWeight'];
    final insufficient = composition['status'] == 'INSUFFICIENT_DATA';
    final weightsDiffer = targetContentWeight != null &&
        targetDeliveryWeight != null &&
        (targetContentWeight != contentWeight ||
            targetDeliveryWeight != deliveryWeight);
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Cấu phần điểm',
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Text(weightsDiffer
                ? 'Nội dung $contentWeight%  •  Cách trình bày $deliveryWeight% (mục tiêu $targetContentWeight/$targetDeliveryWeight%)'
                : 'Nội dung $contentWeight%  •  Cách trình bày $deliveryWeight%'),
            if (confidence != null && confidence! > 0) ...[
              const SizedBox(height: 4),
              Text(
                  'Tỷ lệ khung hình nhận diện được khuôn mặt: ${(confidence! * 100).round()}%'),
            ],
            if (insufficient) ...[
              const SizedBox(height: 8),
              Text(
                  'Dữ liệu cách trình bày chưa đủ; điểm hiện tại chỉ tính nội dung.'),
            ],
          ],
        ),
      ),
    );
  }
}

class _BulletList extends StatelessWidget {
  const _BulletList({required this.title, required this.items});

  final String title;
  final List<String> items;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title,
              style: Theme.of(context)
                  .textTheme
                  .labelLarge
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          ...items.map((item) => Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('•  '),
                    Expanded(child: Text(item)),
                  ],
                ),
              )),
        ],
      );
}

class _MediaStatusCard extends StatelessWidget {
  const _MediaStatusCard({required this.captures, required this.coaching});

  final List<MediaCapture> captures;
  final CoachingInsight? coaching;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final voice = coaching?.voiceStatus ??
        (captures.any((capture) => capture.modality == 'AUDIO')
            ? captures
                .firstWhere((capture) => capture.modality == 'AUDIO')
                .status
            : 'INSUFFICIENT_DATA');
    final visual = coaching?.nonVerbalStatus ??
        (captures.any((capture) => capture.modality == 'VIDEO')
            ? captures
                .firstWhere((capture) => capture.modality == 'VIDEO')
                .status
            : 'INSUFFICIENT_DATA');
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(context.tr('practice-result-media-title'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Text(context.tr('practice-result-media-hint'),
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: scheme.onSurfaceVariant)),
            const SizedBox(height: 12),
            _StatusRow(
              icon: Icons.graphic_eq_rounded,
              label: context.tr('practice-result-voice'),
              status: voice,
            ),
            const SizedBox(height: 8),
            _StatusRow(
              icon: Icons.visibility_outlined,
              label: context.tr('practice-result-vision'),
              status: visual,
            ),
          ],
        ),
      ),
    );
  }
}

class _FacialExpressionSummaryCard extends StatelessWidget {
  const _FacialExpressionSummaryCard({required this.summary});

  final FacialExpressionInsight summary;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    const expressions = [
      'neutral',
      'happy',
      'sad',
      'angry',
      'fear',
      'surprise',
      'disgust',
    ];
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              context.tr('practice-result-expression-title'),
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 5),
            Text(
              context.tr('practice-result-expression-hint'),
              style: Theme.of(context)
                  .textTheme
                  .bodySmall
                  ?.copyWith(color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 12),
            for (final expression in expressions) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Row(
                  children: [
                    SizedBox(
                      width: 112,
                      child: Text(context.tr('expression-$expression')),
                    ),
                    Expanded(
                      child: LinearProgressIndicator(
                        value: (summary.distribution[expression] ?? 0)
                            .clamp(0.0, 1.0),
                      ),
                    ),
                    SizedBox(
                      width: 48,
                      child: Text(
                        '${((summary.distribution[expression] ?? 0) * 100).round()}%',
                        textAlign: TextAlign.end,
                      ),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 2),
            Text(
              context.tr('practice-result-expression-confidence', {
                'samples': summary.sampleCount,
                'confidence': (summary.meanConfidence * 100).round(),
              }),
              style: Theme.of(context)
                  .textTheme
                  .bodySmall
                  ?.copyWith(color: scheme.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusRow extends StatelessWidget {
  const _StatusRow(
      {required this.icon, required this.label, required this.status});

  final IconData icon;
  final String label;
  final String status;

  @override
  Widget build(BuildContext context) {
    final normalized = status.toUpperCase();
    final ready = normalized == 'READY' || normalized == 'ANALYZED';
    final color = ready
        ? Theme.of(context).colorScheme.primary
        : Theme.of(context).colorScheme.onSurfaceVariant;
    final key = switch (normalized) {
      'READY' || 'ANALYZED' => 'practice-result-status-ready',
      'PENDING' ||
      'UPLOADING' ||
      'ANALYZING' =>
        'practice-result-status-pending',
      'FAILED' => 'practice-result-status-failed',
      _ => 'practice-result-status-insufficient',
    };
    return Row(
      children: [
        Icon(icon, size: 20, color: color),
        const SizedBox(width: 8),
        Expanded(child: Text(label)),
        Text(context.tr(key),
            style: TextStyle(color: color, fontWeight: FontWeight.w700)),
      ],
    );
  }
}
