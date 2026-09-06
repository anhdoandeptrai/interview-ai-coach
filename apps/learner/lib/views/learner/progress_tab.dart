import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class ProgressTab extends StatelessWidget {
  const ProgressTab({required this.viewModel, super.key});
  final LearnerViewModel viewModel;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: RefreshIndicator(
          onRefresh: viewModel.loadPublicLeaderboard,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: AppUi.pagePadding,
            children: [
              AppSectionHeader(
                title: context.tr('progress-title'),
                subtitle: context.tr('progress-description'),
              ),
              const SizedBox(height: 16),
              AppMetricCard(
                label: context.tr('progress-completed'),
                value:
                    '${viewModel.history.where((item) => item.status == 'COMPLETED').length}',
                caption: context.tr('progress-completed-hint'),
                icon: Icons.task_alt,
              ),
              const SizedBox(height: 24),
              AppSectionHeader(
                title: context.tr('progress-leaderboard'),
                subtitle: context.tr('progress-leaderboard-description'),
              ),
              const SizedBox(height: 12),
              if (viewModel.leaderboardLoading)
                const Center(child: CircularProgressIndicator())
              else if (viewModel.publicLeaderboard.isEmpty)
                AppEmptyState(
                  icon: Icons.emoji_events_outlined,
                  title: context.tr('home-ranking-warming-up'),
                  message: context.tr('home-ranking-hint'),
                )
              else
                ...viewModel.publicLeaderboard
                    .map((entry) => _LeaderboardTile(entry: entry)),
            ],
          ),
        ),
      );
}

class _LeaderboardTile extends StatelessWidget {
  const _LeaderboardTile({required this.entry});
  final PublicLeaderboardEntry entry;

  @override
  Widget build(BuildContext context) {
    final topThree = entry.rank <= 3;
    return Card.outlined(
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        leading: CircleAvatar(
          backgroundColor: topThree
              ? Theme.of(context).colorScheme.primaryContainer
              : Theme.of(context).colorScheme.surfaceContainerHighest,
          child: Text('#${entry.rank}',
              style: TextStyle(
                  fontWeight: FontWeight.w800,
                  color: topThree
                      ? Theme.of(context).colorScheme.onPrimaryContainer
                      : null)),
        ),
        title: Text(entry.displayName,
            style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text(context.tr('home-completed-practices', {'count': entry.completedSessions})),
        trailing: AppStatusChip(
          label: context.tr('home-points', {'value': entry.averageScore.round()}),
          icon: Icons.trending_up,
          color: Theme.of(context).colorScheme.primary,
        ),
      ),
    );
  }
}
