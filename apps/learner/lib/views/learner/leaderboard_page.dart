import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';
import 'home_tab.dart';

class LeaderboardPage extends StatelessWidget {
  const LeaderboardPage({required this.viewModel, super.key});

  final LearnerViewModel viewModel;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(context.tr('home-leaderboard-title'))),
        body: SafeArea(
          child: RefreshIndicator(
            onRefresh: viewModel.loadPublicLeaderboard,
            child: AnimatedBuilder(
              animation: viewModel,
              builder: (context, _) {
                final entries = viewModel.publicLeaderboard;
                if (viewModel.leaderboardLoading) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (entries.isEmpty) {
                  return ListView(
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 80),
                      Icon(Icons.emoji_events_outlined,
                          color: Theme.of(context).colorScheme.primary,
                          size: 42),
                      const SizedBox(height: 16),
                      Text(context.tr('home-ranking-warming-up'),
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 8),
                      Text(context.tr('home-ranking-hint'),
                          textAlign: TextAlign.center),
                    ],
                  );
                }
                return ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                  itemCount: entries.length,
                  separatorBuilder: (_, __) => const ColoredBox(
                      color: Colors.white,
                      child: Padding(
                          padding: EdgeInsets.symmetric(horizontal: 16),
                          child: Divider(height: 1, color: Color(0xFFE6ECF2)))),
                  itemBuilder: (context, index) => AppReveal(
                      key: ValueKey('leader-${entries[index].id}'),
                      delayMilliseconds: index.clamp(0, 4) * 35,
                      child: _LeaderboardTile(
                        entry: entries[index],
                        radius: BorderRadius.vertical(
                            top: index == 0
                                ? const Radius.circular(16)
                                : Radius.zero,
                            bottom: index == entries.length - 1
                                ? const Radius.circular(16)
                                : Radius.zero),
                        onTap: () => showDialog<void>(
                          context: context,
                          builder: (_) => PublicLearnerProfileDialog(
                            viewModel: viewModel,
                            entry: entries[index],
                          ),
                        ),
                      )),
                );
              },
            ),
          ),
        ),
      );
}

class _LeaderboardTile extends StatelessWidget {
  const _LeaderboardTile(
      {required this.entry, required this.onTap, required this.radius});
  final BorderRadius radius;
  final PublicLeaderboardEntry entry;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.surface,
      borderRadius: radius,
      child: InkWell(
        onTap: onTap,
        borderRadius: radius,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
          decoration: BoxDecoration(
            borderRadius: radius,
          ),
          child: LayoutBuilder(builder: (context, constraints) {
            final compact = constraints.maxWidth < 310 ||
                MediaQuery.textScalerOf(context).scale(14) > 17;
            final points = AppAnimatedValue(
              value: entry.averageScore,
              child: Text(
                  context
                      .tr('home-points', {'value': entry.averageScore.round()}),
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                      color: scheme.primary, fontWeight: FontWeight.w800)),
            );
            return Row(children: [
              AppAnimatedValue(
                  value: entry.rank,
                  child: Text('#${entry.rank}',
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                          color: scheme.onSurfaceVariant,
                          fontWeight: FontWeight.w800))),
              const SizedBox(width: 10),
              CircleAvatar(
                  radius: 18,
                  backgroundColor: const Color(0xFFF3F5F9),
                  foregroundColor: scheme.onSurface,
                  child: Text(entry.displayName.trim().isEmpty
                      ? '?'
                      : entry.displayName.trim()[0].toUpperCase())),
              const SizedBox(width: 11),
              Expanded(
                  child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(entry.displayName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context)
                          .textTheme
                          .titleSmall
                          ?.copyWith(fontWeight: FontWeight.w800)),
                  Text(
                      context.tr(
                          'home-sessions', {'count': entry.completedSessions}),
                      style: Theme.of(context)
                          .textTheme
                          .bodySmall
                          ?.copyWith(color: scheme.onSurfaceVariant)),
                  if (compact) ...[const SizedBox(height: 4), points],
                ],
              )),
              if (!compact) ...[const SizedBox(width: 10), points],
            ]);
          }),
        ),
      ),
    );
  }
}
