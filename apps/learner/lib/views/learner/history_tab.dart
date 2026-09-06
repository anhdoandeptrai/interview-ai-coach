import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class HistoryTab extends StatelessWidget {
  const HistoryTab({required this.viewModel, super.key});
  final LearnerViewModel viewModel;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: RefreshIndicator(
          onRefresh: viewModel.loadHistory,
          child: viewModel.historyLoading
              ? const Center(child: CircularProgressIndicator())
              : viewModel.history.isEmpty
                  ? ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: AppUi.pagePadding,
                      children: [
                        AppEmptyState(
                          icon: Icons.history_toggle_off,
                          title: context.tr('history-empty-title'),
                          message: context.tr('history-empty-message'),
                        ),
                      ],
                    )
                  : ListView.separated(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: AppUi.pagePadding,
                      itemCount: viewModel.history.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 12),
                      itemBuilder: (context, index) =>
                          _HistoryItem(session: viewModel.history[index]),
                    ),
        ),
      );
}

class _HistoryItem extends StatelessWidget {
  const _HistoryItem({required this.session});
  final PracticeSession session;

  @override
  Widget build(BuildContext context) {
    final evaluation = session.evaluation;
    final completed = evaluation?.status == 'SUCCEEDED';
    return Card.outlined(
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        leading: CircleAvatar(
          backgroundColor: completed
              ? Theme.of(context).colorScheme.primaryContainer
              : Theme.of(context).colorScheme.surfaceContainerHighest,
          child: Text(evaluation?.score?.toString() ?? '—'),
        ),
        title: Text(session.questionSet.title,
            maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(completed
            ? evaluation?.summary ?? context.tr('history-feedback-ready')
            : context.tr('home-session-status', {'status': session.status.toLowerCase()})),
        trailing: Icon(
          completed ? Icons.check_circle_outline : Icons.more_horiz,
          color: completed
              ? Theme.of(context).colorScheme.primary
              : Theme.of(context).colorScheme.onSurfaceVariant,
        ),
      ),
    );
  }
}
