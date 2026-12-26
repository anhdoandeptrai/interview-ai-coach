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
    this.onStartAnotherPractice,
    super.key,
  });

  final LearnerViewModel viewModel;
  final PracticeSession session;
  final Future<void> Function()? onStartAnotherPractice;

  @override
  State<PracticeResultPage> createState() => _PracticeResultPageState();
}

class _PracticeResultPageState extends State<PracticeResultPage> {
  Timer? _poller;
  final TextEditingController _chatController = TextEditingController();
  bool _refreshing = false;
  String? _loadedChatSessionId;

  PracticeSession get _currentSession {
    final active = widget.viewModel.practiceSession;
    if (active?.id == widget.session.id) return active!;
    for (final item in widget.viewModel.history) {
      if (item.id == widget.session.id) return item;
    }
    return widget.session;
  }

  @override
  void initState() {
    super.initState();
    unawaited(_refresh());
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
      _loadedChatSessionId = widget.session.id;
    } catch (_) {
      if (mounted) {
        final l10n = AppLocalizations.of(context);
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('practice-chat-load-error'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
      }
    }
  }

  Future<void> _sendChatMessage([String? prompt]) async {
    if (widget.viewModel.practiceChatSending) return;
    if (prompt != null) _chatController.text = prompt;
    final message = (prompt ?? _chatController.text).trim();
    if (message.isEmpty) return;
    try {
      await widget.viewModel
          .sendPracticeChatMessage(widget.session.id, message);
      if (mounted) _chatController.clear();
    } catch (_) {
      if (mounted) {
        final l10n = AppLocalizations.of(context);
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('practice-chat-send-error'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
      }
    }
  }

  Future<void> _deleteChat() async {
    final l10n = AppLocalizations.of(context);
    final accepted = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            scrollable: true,
            title: Text(l10n.t('practice-chat-delete-title')),
            content: Text(l10n.t('practice-chat-delete-description')),
            actions: [
              TextButton(
                  onPressed: () => Navigator.of(dialogContext).pop(false),
                  child: Text(l10n.t('common-cancel'))),
              FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: Theme.of(dialogContext).colorScheme.error,
                    foregroundColor:
                        Theme.of(dialogContext).colorScheme.onError,
                  ),
                  onPressed: () => Navigator.of(dialogContext).pop(true),
                  child: Text(l10n.t('common-delete'))),
            ],
          ),
        ) ??
        false;
    if (!accepted) return;
    try {
      await widget.viewModel.deletePracticeChat(widget.session.id);
    } catch (_) {
      if (mounted) {
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('practice-chat-delete-error'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
      }
    }
  }

  Future<void> _refresh() async {
    if (_refreshing) return;
    _refreshing = true;
    try {
      await widget.viewModel
          .refreshPracticeStatus(sessionId: widget.session.id);
      await widget.viewModel.refreshMediaStatus(sessionId: widget.session.id);
      final current = _currentSession;
      if (current.evaluation?.status == 'SUCCEEDED' &&
          _loadedChatSessionId != current.id) {
        await _loadChat();
      }
      if (current.evaluation?.status == 'SUCCEEDED' ||
          current.evaluation?.status == 'FAILED') {
        _poller?.cancel();
      }
      if (mounted) setState(() {});
    } finally {
      _refreshing = false;
    }
  }

  Future<void> _retryEvaluation() async {
    _startPolling();
    await widget.viewModel.retryEvaluation(sessionId: widget.session.id);
  }

  Future<void> _startAnotherPractice() async {
    final callback = widget.onStartAnotherPractice;
    final route = ModalRoute.of(context);
    Navigator.of(context).pop();
    if (route != null) await route.completed;
    if (callback != null) await callback();
  }

  @override
  Widget build(BuildContext context) => DefaultTabController(
        length: 3,
        child: AnimatedBuilder(
          animation: widget.viewModel,
          builder: (context, _) {
            final session = _currentSession;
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
                bottom: TabBar(
                  tabs: [
                    const Tab(text: 'Tổng quan'),
                    const Tab(text: 'Chi tiết'),
                    Tab(text: context.tr('practice-result-coach-tab')),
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
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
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
                AppLocalizations.of(context)
                    .errorMessage(widget.viewModel.error),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ],
            const SizedBox(height: 14),
            if (widget.onStartAnotherPractice != null) ...[
              SizedBox(
                height: 52,
                child: FilledButton.icon(
                  onPressed: _startAnotherPractice,
                  icon: const Icon(Icons.refresh_rounded),
                  label: Text(context.tr('practice-result-new-session')),
                ),
              ),
              const SizedBox(height: 7),
            ],
            SizedBox(
              height: 48,
              child: OutlinedButton(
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
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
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
            if (session.questionSet.questions.isNotEmpty) ...[
              const SizedBox(height: 10),
              _AnswerReviewCard(
                questions: session.questionSet.questions,
                answers: session.answers,
              ),
            ],
            const SizedBox(height: 10),
            _MediaStatusCard(
              captures: widget.viewModel.mediaCaptures,
              coaching: widget.viewModel.coachingInsight,
            ),
            if (session.coachingSummary?.nonVerbal != null) ...[
              const SizedBox(height: 10),
              _InterviewPresenceSummaryCard(
                summary: session.coachingSummary!,
              ),
            ],
          ],
        ),
      );

  Widget _buildChat(BuildContext context, {required PracticeSession session}) {
    if (session.status == 'COMPLETED' &&
        session.evaluation?.status == 'SUCCEEDED') {
      return _PracticeChatCard(
        sessionScore: session.evaluation?.score,
        messages: widget.viewModel.practiceChatMessages,
        loading: widget.viewModel.practiceChatLoading,
        sending: widget.viewModel.practiceChatSending,
        controller: _chatController,
        onSend: _sendChatMessage,
        onDelete: _deleteChat,
        onRefresh: _loadChat,
      );
    }
    final content = session.status != 'COMPLETED'
        ? _ChatAvailabilityCard(
            message: context.tr('practice-result-chat-after-complete'),
          )
        : session.evaluation?.status == 'FAILED'
            ? _ChatAvailabilityCard(
                message: context.tr('practice-result-chat-evaluation-failed'),
                failed: true,
                onRetry: widget.viewModel.evaluating ? null : _retryEvaluation,
              )
            : _ChatAvailabilityCard(
                message: context.tr('practice-result-chat-waiting'),
                loading: true,
              );
    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [content],
      ),
    );
  }

  @override
  void dispose() {
    _poller?.cancel();
    _chatController.dispose();
    super.dispose();
  }
}

class _ChatAvailabilityCard extends StatelessWidget {
  const _ChatAvailabilityCard({
    required this.message,
    this.loading = false,
    this.failed = false,
    this.onRetry,
  });

  final String message;
  final bool loading;
  final bool failed;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (loading) ...[
              const LinearProgressIndicator(),
              const SizedBox(height: 14),
            ],
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  failed ? Icons.error_outline_rounded : Icons.forum_outlined,
                  color: failed ? scheme.error : scheme.primary,
                ),
                const SizedBox(width: 10),
                Expanded(child: Text(message)),
              ],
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
}

class _PracticeChatCard extends StatelessWidget {
  const _PracticeChatCard({
    required this.sessionScore,
    required this.messages,
    required this.loading,
    required this.sending,
    required this.controller,
    required this.onSend,
    required this.onDelete,
    required this.onRefresh,
  });

  final int? sessionScore;
  final List<PracticeChatMessage> messages;
  final bool loading;
  final bool sending;
  final TextEditingController controller;
  final Future<void> Function([String? prompt]) onSend;
  final VoidCallback onDelete;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final prompts = [
      (
        context.tr('practice-result-coach-prompt-score'),
        'practice-result-coach-prompt-score',
      ),
      (
        context.tr('practice-result-coach-prompt-star'),
        'practice-result-coach-prompt-star',
      ),
      (
        context.tr('practice-result-coach-prompt-practice'),
        'practice-result-coach-prompt-practice',
      ),
    ];
    return SafeArea(
      top: false,
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 14, 12),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 22,
                  backgroundColor: scheme.primaryContainer,
                  child: Icon(Icons.auto_awesome_rounded,
                      color: scheme.primary, size: 21),
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        context.tr('practice-result-coach-title'),
                        style: Theme.of(context)
                            .textTheme
                            .titleSmall
                            ?.copyWith(fontWeight: FontWeight.w800),
                      ),
                      Text(
                        sessionScore == null
                            ? context.tr('practice-result-coach-context')
                            : '${context.tr('practice-result-coach-context')} · $sessionScore/100',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context)
                            .textTheme
                            .bodySmall
                            ?.copyWith(color: scheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: context.tr('practice-result-chat-delete'),
                  onPressed: messages.isEmpty ? null : onDelete,
                  icon: const Icon(Icons.delete_outline_rounded),
                ),
              ],
            ),
          ),
          Divider(height: 1, color: scheme.outlineVariant),
          Expanded(
            child: RefreshIndicator(
              onRefresh: onRefresh,
              child: loading
                  ? ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      children: const [
                        SizedBox(
                          height: 240,
                          child: Center(child: CircularProgressIndicator()),
                        ),
                      ],
                    )
                  : ListView.separated(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
                      itemCount: messages.isEmpty ? 1 : messages.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (context, index) {
                        if (messages.isEmpty) {
                          return const _CoachWelcome();
                        }
                        final message = messages[index];
                        final isUser = message.role == 'user';
                        return Align(
                          alignment: isUser
                              ? Alignment.centerRight
                              : Alignment.centerLeft,
                          child: Semantics(
                            label: isUser
                                ? context.tr('common-you')
                                : context.tr('practice-result-coach-title'),
                            child: Container(
                              constraints: const BoxConstraints(maxWidth: 320),
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 14, vertical: 11),
                              decoration: BoxDecoration(
                                color: isUser
                                    ? scheme.primaryContainer
                                    : scheme.surfaceContainerLow,
                                borderRadius: BorderRadius.circular(16),
                                border: isUser
                                    ? null
                                    : Border.all(color: scheme.outlineVariant),
                              ),
                              child: Text(
                                message.text,
                                style: Theme.of(context)
                                    .textTheme
                                    .bodyMedium
                                    ?.copyWith(height: 1.4),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ),
          if (messages.isEmpty && !loading)
            SizedBox(
              height: 48,
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                itemCount: prompts.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (context, index) => ActionChip(
                  label: Text(prompts[index].$1),
                  onPressed: () => onSend(context.tr(prompts[index].$2)),
                ),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 9, 16, 10),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: TextField(
                    controller: controller,
                    minLines: 1,
                    maxLines: 4,
                    maxLength: 3000,
                    textCapitalization: TextCapitalization.sentences,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) => onSend(),
                    decoration: InputDecoration(
                      hintText: context.tr('practice-result-coach-input'),
                      counterText: '',
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(18),
                      ),
                      contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16, vertical: 12),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  tooltip: context.tr('practice-result-chat-send'),
                  onPressed: sending ? null : () => onSend(),
                  icon: sending
                      ? const SizedBox.square(
                          dimension: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.send_rounded),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CoachWelcome extends StatelessWidget {
  const _CoachWelcome();

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(15),
          decoration: BoxDecoration(
            color: scheme.surfaceContainerLow,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: scheme.outlineVariant),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.auto_awesome_rounded,
                      size: 17, color: scheme.primary),
                  const SizedBox(width: 7),
                  Text(context.tr('practice-result-coach-title'),
                      style: Theme.of(context)
                          .textTheme
                          .labelLarge
                          ?.copyWith(fontWeight: FontWeight.w800)),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                context.tr('practice-result-coach-empty'),
                style: Theme.of(context)
                    .textTheme
                    .bodyMedium
                    ?.copyWith(height: 1.4),
              ),
            ],
          ),
        ),
      ],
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
    final gradient = failed
        ? const [Color(0xFF991B1B), Color(0xFFDC2626)]
        : ready
            ? const [Color(0xFF1E40AF), Color(0xFF2563EB)]
            : const [Color(0xFF334155), Color(0xFF475569)];
    final progress =
        score == null ? null : score!.clamp(0, 100).toDouble() / 100;
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: gradient,
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x181E40AF),
            blurRadius: 15,
            offset: Offset(0, 5),
          ),
        ],
      ),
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
                      color: Colors.white.withValues(alpha: .14),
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
                          color: Colors.white,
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
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    context.tr('practice-result-title'),
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w800,
                        ),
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
                    backgroundColor: Colors.white.withValues(alpha: .24),
                    color: Colors.white,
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
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800),
                        ),
                        Text(
                          '/100',
                          style: Theme.of(context)
                              .textTheme
                              .labelSmall
                              ?.copyWith(color: Colors.white70),
                        ),
                      ],
                    )
                  else
                    Icon(
                      failed
                          ? Icons.error_outline_rounded
                          : Icons.hourglass_top_rounded,
                      color: Colors.white,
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
    final l10n = AppLocalizations.of(context);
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
            Text(l10n.t('practice-result-score-composition'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Text(
              '${l10n.t('practice-result-content-weight', {
                    'weight': contentWeight
                  })}  •  ${l10n.t('practice-result-delivery-weight', {
                    'weight': deliveryWeight
                  })}',
            ),
            if (weightsDiffer)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(l10n.t('practice-result-target-weight', {
                  'content': targetContentWeight,
                  'delivery': targetDeliveryWeight,
                })),
              ),
            if (confidence != null && confidence! > 0) ...[
              const SizedBox(height: 4),
              Text(l10n.t('practice-result-face-detection-confidence', {
                'percent': (confidence! * 100).round(),
              })),
            ],
            if (insufficient) ...[
              const SizedBox(height: 8),
              Text(l10n.t('practice-result-insufficient-content-only')),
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

class _AnswerReviewCard extends StatelessWidget {
  const _AnswerReviewCard({
    required this.questions,
    required this.answers,
  });

  final List<Question> questions;
  final List<SessionAnswer> answers;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card.outlined(
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 15, 16, 5),
            child: Text(
              context.tr('practice-review-written'),
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
          ),
          for (var index = 0; index < questions.length; index++)
            _AnswerReviewTile(
              index: index,
              question: questions[index],
              answer: answers.cast<SessionAnswer?>().firstWhere(
                    (answer) => answer?.questionId == questions[index].id,
                    orElse: () => null,
                  ),
              color: scheme.primary,
            ),
        ],
      ),
    );
  }
}

class _AnswerReviewTile extends StatelessWidget {
  const _AnswerReviewTile({
    required this.index,
    required this.question,
    required this.answer,
    required this.color,
  });

  final int index;
  final Question question;
  final SessionAnswer? answer;
  final Color color;

  @override
  Widget build(BuildContext context) => ExpansionTile(
        initiallyExpanded: index == 0,
        leading: CircleAvatar(
          radius: 15,
          backgroundColor: Theme.of(context).colorScheme.primaryContainer,
          child: Text('${index + 1}',
              style: TextStyle(
                  color: color, fontSize: 12, fontWeight: FontWeight.w800)),
        ),
        title: Text(
          question.prompt,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context)
              .textTheme
              .bodyMedium
              ?.copyWith(fontWeight: FontWeight.w700),
        ),
        subtitle: Text(context.tr(answer == null
            ? 'practice-result-answer-missing'
            : 'practice-result-answer-saved')),
        childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: Text(
              answer?.response ??
                  context.tr('practice-result-answer-missing-hint'),
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(height: 1.45),
            ),
          ),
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

class _InterviewPresenceSummaryCard extends StatelessWidget {
  const _InterviewPresenceSummaryCard({required this.summary});

  final CoachingSummary summary;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final metrics = summary.nonVerbal ?? const <String, double?>{};
    final indicators = [
      (
        'eyeContactRatio',
        'practice-result-focus-good',
        'practice-result-focus-work',
        .65,
      ),
      (
        'headPoseStability',
        'practice-result-posture-good',
        'practice-result-posture-work',
        .65,
      ),
    ];
    final availableIndicators =
        indicators.where((indicator) => metrics[indicator.$1] != null).toList();
    if (availableIndicators.isEmpty) return const SizedBox.shrink();

    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              context.tr('practice-result-presence-title'),
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 5),
            Text(
              context.tr('practice-result-presence-hint'),
              style: Theme.of(context)
                  .textTheme
                  .bodySmall
                  ?.copyWith(color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 12),
            for (final indicator in availableIndicators) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        context.tr(metrics[indicator.$1]! >= indicator.$4
                            ? indicator.$2
                            : indicator.$3),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Expanded(
                      child: LinearProgressIndicator(
                        value: metrics[indicator.$1]!.clamp(0.0, 1.0),
                      ),
                    ),
                    SizedBox(
                      width: 48,
                      child: Text(
                        '${(metrics[indicator.$1]!.clamp(0.0, 1.0) * 100).round()}%',
                        textAlign: TextAlign.end,
                      ),
                    ),
                  ],
                ),
              ),
            ],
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
