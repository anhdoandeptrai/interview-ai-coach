import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class HomeDashboardTab extends StatelessWidget {
  const HomeDashboardTab({
    required this.viewModel,
    required this.profile,
    required this.onInterview,
    required this.onResume,
    required this.onJobs,
    required this.onLeaderboard,
    required this.onLearner,
    super.key,
  });

  final LearnerViewModel viewModel;
  final UserProfile profile;
  final VoidCallback onInterview;
  final Future<void> Function() onResume;
  final VoidCallback onJobs;
  final VoidCallback onLeaderboard;
  final ValueChanged<PublicLeaderboardEntry> onLearner;

  @override
  Widget build(BuildContext context) {
    final parts = profile.displayName
        .trim()
        .split(RegExp(r'\s+'))
        .where((part) => part.isNotEmpty)
        .toList();
    final isVietnamese =
        Localizations.localeOf(context).languageCode.toLowerCase() == 'vi';
    final name = parts.isEmpty ? '' : (isVietnamese ? parts.last : parts.first);
    final current = viewModel.practiceSession;
    final resumable = current?.status == 'IN_PROGRESS' &&
        current?.questionSet.questions.isNotEmpty == true;
    final completed = viewModel.history
        .where((session) => session.status == 'COMPLETED')
        .toList();
    final now = DateTime.now();
    final monday = DateTime(now.year, now.month, now.day)
        .subtract(Duration(days: now.weekday - 1));
    final days = List.generate(7, (index) => monday.add(Duration(days: index)));
    final weekSessions = completed.where((session) {
      final date = session.createdAt?.toLocal();
      return date != null &&
          !date.isBefore(monday) &&
          date.isBefore(monday.add(const Duration(days: 7)));
    }).toList();
    final activeDates = weekSessions.map((session) {
      final date = session.createdAt!.toLocal();
      return DateTime(date.year, date.month, date.day);
    }).toSet();
    final jobs = viewModel.visibleOpportunities;
    final leaders = viewModel.publicLeaderboard.take(3).toList();
    return SafeArea(
      bottom: false,
      child: RefreshIndicator(
        onRefresh: () async => Future.wait([
          viewModel.loadHistory(),
          viewModel.loadPublicLeaderboard(),
          viewModel.loadOpportunities(),
          viewModel.loadDocuments(),
        ]),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(
            16,
            16,
            16,
            AppUi.bottomContentPadding(context),
          ),
          children: [
            _hero(context, resumable, name),
            const SizedBox(height: 22),
            _weekly(context, days, activeDates, weekSessions.length),
            const SizedBox(height: 18),
            _jobs(context, jobs.isEmpty ? null : jobs.first),
            const SizedBox(height: 18),
            _leaderboard(context, leaders),
          ],
        ),
      ),
    );
  }

  Widget _hero(BuildContext context, bool resumable, String name) =>
      LayoutBuilder(
        builder: (context, constraints) {
          final showIllustration = constraints.maxWidth >= 340 &&
              MediaQuery.textScalerOf(context).scale(14) <= 17;
          return Container(
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(22),
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Color(0xFF1E40AF), Color(0xFF2563EB)],
              ),
              boxShadow: const [
                BoxShadow(
                    color: Color(0x1A1E40AF),
                    blurRadius: 20,
                    offset: Offset(0, 9))
              ],
            ),
            child: Stack(children: [
              if (showIllustration)
                Positioned(
                  right: -17,
                  top: 64,
                  bottom: 60,
                  width: 170,
                  child: Image.asset('assets/brand/coach-hero.png',
                      fit: BoxFit.cover,
                      alignment: Alignment.centerRight,
                      excludeFromSemantics: true),
                ),
              Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      context.tr('home-greeting', {'name': name}),
                      style:
                          Theme.of(context).textTheme.headlineSmall?.copyWith(
                                color: Colors.white,
                                fontSize: 25,
                                fontWeight: FontWeight.w800,
                                height: 1.15,
                              ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      child: Divider(
                        height: 1,
                        color: Colors.white.withValues(alpha: .2),
                      ),
                    ),
                    Padding(
                      padding:
                          EdgeInsets.only(right: showIllustration ? 108 : 0),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                              context.tr(resumable
                                  ? 'home-resume-title'
                                  : 'home-practice-interview-title'),
                              style: Theme.of(context)
                                  .textTheme
                                  .titleLarge
                                  ?.copyWith(
                                      color: Colors.white,
                                      fontSize: 22,
                                      height: 1.18,
                                      fontWeight: FontWeight.w800)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 22),
                    FilledButton.icon(
                      onPressed: resumable ? onResume : onInterview,
                      icon: Icon(
                          resumable
                              ? Icons.play_arrow_rounded
                              : Icons.mic_rounded,
                          size: 21),
                      label: Text(
                          context.tr(resumable
                              ? 'home-resume-action'
                              : 'home-interview-action'),
                          textAlign: TextAlign.center),
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF1E40AF),
                        minimumSize: const Size.fromHeight(50),
                        textStyle: Theme.of(context)
                            .textTheme
                            .labelLarge
                            ?.copyWith(
                                fontSize: 14, fontWeight: FontWeight.w800),
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14)),
                      ),
                    ),
                  ],
                ),
              ),
            ]),
          );
        },
      );

  Widget _weekly(BuildContext context, List<DateTime> days,
      Set<DateTime> activeDates, int count) {
    final scheme = Theme.of(context).colorScheme;
    final labels = Localizations.localeOf(context).languageCode == 'en'
        ? const ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
        : const ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    return _surface(
        context,
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(Icons.calendar_month_outlined,
                color: scheme.primary, size: 22),
            const SizedBox(width: 9),
            Expanded(child: _heading(context, context.tr('home-week-title'))),
            AppAnimatedValue(
              value: viewModel.historyLoading ? 'loading' : count,
              child: Text(
                  viewModel.historyLoading
                      ? '…'
                      : context.tr('home-sessions', {'count': count}),
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: scheme.primary,
                        fontWeight: FontWeight.w800,
                      )),
            ),
          ]),
          const SizedBox(height: 13),
          Row(children: [
            for (var index = 0; index < days.length; index++) ...[
              if (index > 0) const SizedBox(width: 5),
              Expanded(
                  child: AspectRatio(
                aspectRatio: 1,
                child: AppReveal(
                    key: ValueKey(
                        'week-${days[index]}-${activeDates.contains(DateUtils.dateOnly(days[index]))}-${viewModel.historyLoading}'),
                    delayMilliseconds: index * 22,
                    child: AnimatedContainer(
                      duration: AppMotion.duration(context, 220),
                      curve: Curves.easeOutCubic,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: activeDates.contains(DateTime(days[index].year,
                                days[index].month, days[index].day))
                            ? scheme.primary
                            : scheme.surfaceContainerLow,
                        shape: BoxShape.circle,
                        border: Border.all(
                            color:
                                DateUtils.isSameDay(days[index], DateTime.now())
                                    ? scheme.primary
                                    : scheme.outlineVariant),
                      ),
                      child: Text(labels[index],
                          style: TextStyle(
                            color: activeDates.contains(DateTime(
                                    days[index].year,
                                    days[index].month,
                                    days[index].day))
                                ? Colors.white
                                : scheme.onSurfaceVariant,
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                          )),
                    )),
              )),
            ],
          ]),
          if (!viewModel.historyLoading && count == 0) ...[
            const SizedBox(height: 9),
            Text(context.tr('home-week-empty'),
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: scheme.onSurfaceVariant)),
          ],
        ]));
  }

  Widget _jobs(BuildContext context, Opportunity? job) {
    final scheme = Theme.of(context).colorScheme;
    return _surface(
        context,
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _heading(
              context,
              context.tr('home-highlight-job'),
              TextButton(
                  onPressed: onJobs,
                  child: Text(context.tr('common-see-all')))),
          if (viewModel.opportunitiesLoading)
            const _LoadingSection()
          else if (job == null)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(Icons.work_outline_rounded, color: scheme.primary),
              title: Text(context.tr('home-no-new-roles')),
              subtitle: Text(context.tr('home-jobs-hint')),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: onJobs,
            )
          else
            InkWell(
              onTap: onJobs,
              borderRadius: BorderRadius.circular(12),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 9),
                child: Row(children: [
                  Container(
                    width: 48,
                    height: 48,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: scheme.primaryContainer.withValues(alpha: .5),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: job.organizationName.toUpperCase().contains('UEF')
                        ? Image.asset('assets/brand/logo-horizontal.png',
                            width: 42, height: 38, fit: BoxFit.contain)
                        : Text(
                            job.organizationName.trim().isEmpty
                                ? '•'
                                : job.organizationName.trim()[0].toUpperCase(),
                            style: TextStyle(
                                color: scheme.primary,
                                fontWeight: FontWeight.w800,
                                fontSize: 18)),
                  ),
                  const SizedBox(width: 11),
                  Expanded(
                      child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                        Text(job.title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .titleSmall
                                ?.copyWith(
                                    fontWeight: FontWeight.w800, fontSize: 14)),
                        Text(job.organizationName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .bodySmall
                                ?.copyWith(
                                    color: scheme.onSurfaceVariant,
                                    fontSize: 12)),
                        if (job.location?.trim().isNotEmpty == true)
                          Text(job.location!,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context)
                                  .textTheme
                                  .bodySmall
                                  ?.copyWith(
                                      color: scheme.onSurfaceVariant,
                                      fontSize: 12)),
                      ])),
                  Icon(Icons.arrow_forward_rounded, color: scheme.primary),
                ]),
              ),
            ),
        ]));
  }

  Widget _leaderboard(
      BuildContext context, List<PublicLeaderboardEntry> entries) {
    final scheme = Theme.of(context).colorScheme;
    return _surface(
        context,
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          _heading(
              context,
              context.tr('home-leaderboard-title'),
              TextButton(
                  onPressed: onLeaderboard,
                  child: Text(context.tr('home-leaderboard-view-all')))),
          if (viewModel.leaderboardLoading)
            const _LoadingSection()
          else if (entries.isEmpty)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(Icons.emoji_events_outlined, color: scheme.primary),
              title: Text(context.tr('home-ranking-warming-up')),
              subtitle: Text(context.tr('home-ranking-hint')),
            )
          else
            for (final entry in entries)
              AppReveal(
                  key: ValueKey('home-leader-${entry.id}'),
                  delayMilliseconds: (entry.rank - 1).clamp(0, 4) * 35,
                  child: InkWell(
                    onTap: () => onLearner(entry),
                    borderRadius: BorderRadius.circular(10),
                    child: ConstrainedBox(
                        constraints: const BoxConstraints(minHeight: 49),
                        child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 8),
                            child: Row(children: [
                              SizedBox(
                                  width: 30,
                                  child: Icon(Icons.workspace_premium_rounded,
                                      color: switch (entry.rank) {
                                        1 => const Color(0xFFDA9B16),
                                        2 => const Color(0xFF8190A3),
                                        3 => const Color(0xFFAA7145),
                                        _ => scheme.onSurfaceVariant,
                                      },
                                      size: 22)),
                              CircleAvatar(
                                  radius: 17,
                                  backgroundColor: scheme.primaryContainer,
                                  child: Text(
                                      entry.displayName.trim().isEmpty
                                          ? '?'
                                          : entry.displayName
                                              .trim()[0]
                                              .toUpperCase(),
                                      style: TextStyle(
                                          color: scheme.primary,
                                          fontWeight: FontWeight.w800))),
                              const SizedBox(width: 10),
                              Expanded(
                                  child: Text(entry.displayName,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodyMedium
                                          ?.copyWith(
                                              fontWeight: FontWeight.w700,
                                              fontSize: 13))),
                              Text(
                                  context.tr('home-points',
                                      {'value': entry.averageScore.round()}),
                                  style: Theme.of(context)
                                      .textTheme
                                      .labelMedium
                                      ?.copyWith(
                                          color: scheme.primary,
                                          fontWeight: FontWeight.w800,
                                          fontSize: 12)),
                            ]))),
                  )),
        ]));
  }

  Widget _heading(BuildContext context, String title, [Widget? action]) =>
      Row(children: [
        Expanded(
            child: Text(title,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontFamily: 'packages/interview_mobile_ui/SpaceGrotesk',
                    fontSize: 17,
                    fontWeight: FontWeight.w800))),
        if (action != null) action,
      ]);

  Widget _surface(BuildContext context, Widget child) => Material(
        color: Theme.of(context).colorScheme.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: Theme.of(context).colorScheme.outlineVariant),
        ),
        clipBehavior: Clip.antiAlias,
        child: Padding(padding: const EdgeInsets.all(16), child: child),
      );
}

class _LoadingSection extends StatelessWidget {
  const _LoadingSection();
  @override
  Widget build(BuildContext context) => const Padding(
        padding: EdgeInsets.symmetric(vertical: 16),
        child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
      );
}
