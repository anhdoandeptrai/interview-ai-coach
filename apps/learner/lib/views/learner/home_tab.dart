import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class HomeTab extends StatelessWidget {
  const HomeTab({
    required this.viewModel,
    required this.profile,
    required this.onStartInterview,
    required this.onStartPresentation,
    required this.onStartQuickPractice,
    required this.onOpenPractice,
    required this.onOpenJobs,
    required this.onOpenProfile,
    required this.onOpenNotifications,
    required this.unreadNotificationCount,
    required this.initials,
    super.key,
  });

  final LearnerViewModel viewModel;
  final UserProfile profile;
  final Future<void> Function() onStartInterview;
  final Future<void> Function() onStartPresentation;
  final Future<void> Function(
          PracticeMode mode, int questionCount, int durationSeconds)
      onStartQuickPractice;
  final VoidCallback onOpenPractice;
  final VoidCallback onOpenJobs;
  final VoidCallback onOpenProfile;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final firstName = profile.displayName.split(' ').first;
    final completedSessions =
        viewModel.history.where((item) => item.status == 'COMPLETED').toList();
    final today = DateTime.now();
    final monday = DateTime(today.year, today.month, today.day)
        .subtract(Duration(days: today.weekday - 1));
    final weekDays =
        List.generate(7, (index) => monday.add(Duration(days: index)));
    final activeDates = completedSessions
        .where((session) => session.createdAt != null)
        .map((session) {
          final date = session.createdAt!.toLocal();
          return DateTime(date.year, date.month, date.day);
        })
        .where((date) =>
            !date.isBefore(monday) &&
            date.isBefore(monday.add(const Duration(days: 7))))
        .toSet();
    final activeDays = weekDays.where(activeDates.contains).length;
    final topOpportunity = viewModel.visibleOpportunities.isEmpty
        ? null
        : viewModel.visibleOpportunities.first;
    final top = viewModel.publicLeaderboard.take(3).toList();
    return SafeArea(
      child: RefreshIndicator(
        onRefresh: () async => Future.wait([
          viewModel.loadHistory(),
          viewModel.loadPublicLeaderboard(),
          viewModel.loadConversations(),
          viewModel.loadOpportunities(),
        ]),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: AppUi.pagePadding,
          children: [
            _PracticeHero(
              firstName: firstName,
              cvReady: viewModel.document?.status == 'READY',
              onStartInterview: onStartInterview,
              onStartPresentation: onStartPresentation,
            ),
            const SizedBox(height: 12),
            _SectionHeading(
              title: context.tr('home-quick-drills'),
              action: context.tr('common-see-all'),
              onTap: onOpenPractice,
            ),
            const SizedBox(height: 10),
            SizedBox(
              height: 100,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    child: _QuickDrillCard(
                      icon: Icons.bolt_rounded,
                      accent: scheme.primary,
                      duration: context
                          .tr('practice-duration-minutes', {'minutes': 3}),
                      title: context.tr('home-drill-reflex'),
                      onTap: () => onStartQuickPractice(
                          PracticeMode.interview, 3, 3 * 60),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _QuickDrillCard(
                      icon: Icons.psychology_alt_outlined,
                      accent: scheme.secondary,
                      duration: context
                          .tr('practice-duration-minutes', {'minutes': 8}),
                      title: context.tr('home-drill-focus'),
                      onTap: () => onStartQuickPractice(
                          PracticeMode.interview, 5, 8 * 60),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _QuickDrillCard(
                      icon: Icons.slideshow_rounded,
                      accent: scheme.tertiary,
                      duration: context
                          .tr('practice-duration-minutes', {'minutes': 5}),
                      title: context.tr('home-drill-pitch'),
                      onTap: () => onStartQuickPractice(
                          PracticeMode.presentation, 3, 5 * 60),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            _WeekProgressCard(
              weekDays: weekDays,
              activeDates: activeDates,
              activeDays: activeDays,
              completedThisWeek: completedSessions
                  .where((session) =>
                      session.createdAt != null &&
                      !session.createdAt!.toLocal().isBefore(monday) &&
                      session.createdAt!
                          .toLocal()
                          .isBefore(monday.add(const Duration(days: 7))))
                  .length,
            ),
            const SizedBox(height: 20),
            _SectionHeading(
              title: context.tr('home-highlight-job'),
              action: context.tr('common-see-all'),
              onTap: onOpenJobs,
            ),
            const SizedBox(height: 10),
            if (topOpportunity == null)
              Card.outlined(
                child: ListTile(
                  leading: const Icon(Icons.work_outline_rounded),
                  title: Text(context.tr('home-no-new-roles')),
                  subtitle: Text(context.tr('home-jobs-hint')),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: onOpenJobs,
                ),
              )
            else
              _FeaturedOpportunityCard(
                opportunity: topOpportunity,
                onTap: onOpenJobs,
              ),
            const SizedBox(height: 20),
            _SectionHeading(
                title: context.tr('home-public-ranking'),
                action: context.tr('common-see-all'),
                onTap: onOpenPractice),
            const SizedBox(height: 10),
            if (top.isEmpty)
              Card.outlined(
                  child: ListTile(
                      leading: const Icon(Icons.emoji_events_outlined),
                      title: Text(context.tr('home-ranking-warming-up')),
                      subtitle: Text(context.tr('home-ranking-hint'))))
            else
              Card.outlined(
                child: Column(
                  children: top
                      .map((entry) => InkWell(
                            onTap: () => _showLearnerProfile(context, entry),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 14, vertical: 10),
                              child: Row(children: [
                                CircleAvatar(
                                    radius: 16,
                                    backgroundColor: scheme.primaryContainer,
                                    child: Text('#${entry.rank}',
                                        style: TextStyle(
                                            color: scheme.onPrimaryContainer,
                                            fontSize: 10,
                                            fontWeight: FontWeight.w800))),
                                const SizedBox(width: 10),
                                Expanded(
                                    child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                      Text(entry.displayName,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                              fontWeight: FontWeight.w800)),
                                      const SizedBox(height: 2),
                                      Text(
                                          context.tr(
                                              'home-completed-practices', {
                                            'count': entry.completedSessions
                                          }),
                                          style: Theme.of(context)
                                              .textTheme
                                              .bodySmall
                                              ?.copyWith(
                                                  color:
                                                      scheme.onSurfaceVariant)),
                                    ])),
                                Text(
                                    context.tr('home-points',
                                        {'value': entry.averageScore.round()}),
                                    style: TextStyle(
                                        color: scheme.primary,
                                        fontWeight: FontWeight.w800)),
                              ]),
                            ),
                          ))
                      .toList(),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _showLearnerProfile(
      BuildContext context, PublicLeaderboardEntry entry) async {
    await showDialog<void>(
      context: context,
      builder: (_) => _LearnerProfileDialog(viewModel: viewModel, entry: entry),
    );
  }
}

class _QuickDrillCard extends StatelessWidget {
  const _QuickDrillCard({
    required this.icon,
    required this.accent,
    required this.duration,
    required this.title,
    required this.onTap,
  });

  final IconData icon;
  final Color accent;
  final String duration;
  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(9, 9, 9, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 26,
                height: 26,
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: .08),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(icon, size: 16, color: accent),
              ),
              const SizedBox(height: 5),
              Text(title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                        height: 1.15,
                      )),
              const Spacer(),
              Row(
                children: [
                  Icon(Icons.schedule_rounded,
                      size: 13, color: scheme.onSurfaceVariant),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(duration,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                              fontWeight: FontWeight.w700,
                            )),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _WeekProgressCard extends StatelessWidget {
  const _WeekProgressCard({
    required this.weekDays,
    required this.activeDates,
    required this.activeDays,
    required this.completedThisWeek,
  });

  final List<DateTime> weekDays;
  final Set<DateTime> activeDates;
  final int activeDays;
  final int completedThisWeek;

  static const _labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final today = DateTime.now();
    final todayDate = DateTime(today.year, today.month, today.day);
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: scheme.secondaryContainer,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(Icons.calendar_today_rounded,
                  size: 17, color: scheme.primary),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(context.tr('home-week-title'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context)
                          .textTheme
                          .labelLarge
                          ?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 2),
                  Text('$completedThisWeek phiên • $activeDays/7 ngày',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                            fontWeight: FontWeight.w600,
                          )),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: List.generate(weekDays.length, (index) {
                final day = weekDays[index];
                final done = activeDates.contains(day);
                final current = day == todayDate;
                return Padding(
                  padding: EdgeInsets.only(left: index == 0 ? 0 : 3),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(
                      color: done
                          ? scheme.primary
                          : scheme.surfaceContainerHighest,
                      shape: BoxShape.circle,
                      border: current && !done
                          ? Border.all(color: scheme.primary, width: 1.5)
                          : null,
                    ),
                    child: Center(
                      child: Text(
                        _labels[index],
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: done ? scheme.onPrimary : scheme.outline,
                              fontSize: 7,
                              fontWeight: FontWeight.w800,
                            ),
                      ),
                    ),
                  ),
                );
              }),
            ),
          ],
        ),
      ),
    );
  }
}

class _FeaturedOpportunityCard extends StatelessWidget {
  const _FeaturedOpportunityCard(
      {required this.opportunity, required this.onTap});

  final Opportunity opportunity;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: scheme.primaryContainer,
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Center(
                  child: Text(
                    opportunity.organizationName.trim().isEmpty
                        ? '?'
                        : opportunity.organizationName.trim()[0].toUpperCase(),
                    style: TextStyle(
                      color: scheme.onPrimaryContainer,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(opportunity.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                            )),
                    const SizedBox(height: 2),
                    Text(
                      [
                        opportunity.organizationName,
                        if (opportunity.location?.isNotEmpty == true)
                          opportunity.location!,
                      ].join(' • '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                          ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4),
              Icon(Icons.arrow_forward_rounded,
                  size: 18, color: scheme.primary),
            ],
          ),
        ),
      ),
    );
  }
}

class _LearnerProfileDialog extends StatefulWidget {
  const _LearnerProfileDialog({required this.viewModel, required this.entry});
  final LearnerViewModel viewModel;
  final PublicLeaderboardEntry entry;

  @override
  State<_LearnerProfileDialog> createState() => _LearnerProfileDialogState();
}

class _LearnerProfileDialogState extends State<_LearnerProfileDialog> {
  late final Future<PublicLearnerProfile> _profile;

  @override
  void initState() {
    super.initState();
    _profile = widget.viewModel.publicLearnerProfile(widget.entry.id);
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: Text(widget.entry.displayName),
        content: SizedBox(
          width: 480,
          child: FutureBuilder<PublicLearnerProfile>(
            future: _profile,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const SizedBox(
                    height: 160,
                    child: Center(child: CircularProgressIndicator()));
              }
              if (snapshot.hasError || !snapshot.hasData) {
                return Text(context.tr('errors-load-public-profile'));
              }
              final profile = snapshot.data!;
              return SingleChildScrollView(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(spacing: 8, runSpacing: 8, children: [
                        Chip(
                            label:
                                Text('#${profile.rank ?? widget.entry.rank}')),
                        Chip(
                            label: Text(context.tr('home-points', {
                          'value': (profile.averageScore ??
                                  widget.entry.averageScore)
                              .round()
                        }))),
                        Chip(
                            label: Text(context.tr('home-sessions',
                                {'count': profile.completedSessions}))),
                      ]),
                      if (profile.bio?.trim().isNotEmpty == true) ...[
                        const SizedBox(height: 16),
                        Text(context.tr('common-about'),
                            style: Theme.of(context)
                                .textTheme
                                .titleSmall
                                ?.copyWith(fontWeight: FontWeight.w800)),
                        const SizedBox(height: 4),
                        Text(profile.bio!),
                      ],
                      if (profile.email != null) ...[
                        const SizedBox(height: 16),
                        Text(context.tr('common-contact'),
                            style: Theme.of(context)
                                .textTheme
                                .titleSmall
                                ?.copyWith(fontWeight: FontWeight.w800)),
                        const SizedBox(height: 4),
                        SelectableText(profile.email!),
                      ],
                      const SizedBox(height: 16),
                      Text(context.tr('profile-public-cv'),
                          style: Theme.of(context)
                              .textTheme
                              .titleSmall
                              ?.copyWith(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 6),
                      if (profile.cv == null)
                        Text(context.tr('profile-no-public-cv'))
                      else
                        Card.outlined(
                            child: Padding(
                                padding: const EdgeInsets.all(12),
                                child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(children: [
                                        const Icon(
                                            Icons.picture_as_pdf_outlined),
                                        const SizedBox(width: 8),
                                        Expanded(
                                            child: Text(profile.cv!.filename,
                                                style: const TextStyle(
                                                    fontWeight:
                                                        FontWeight.w700),
                                                overflow:
                                                    TextOverflow.ellipsis))
                                      ]),
                                      if (profile.cv!.extractedText
                                              ?.trim()
                                              .isNotEmpty ==
                                          true) ...[
                                        const SizedBox(height: 10),
                                        Text(profile.cv!.extractedText!,
                                            maxLines: 16,
                                            overflow: TextOverflow.fade),
                                      ],
                                    ]))),
                    ]),
              );
            },
          ),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text(context.tr('common-close')))
        ],
      );
}

class _PracticeHero extends StatelessWidget {
  const _PracticeHero({
    required this.firstName,
    required this.cvReady,
    required this.onStartInterview,
    required this.onStartPresentation,
  });

  final String firstName;
  final bool cvReady;
  final Future<void> Function() onStartInterview;
  final Future<void> Function() onStartPresentation;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('ĐẠI HỌC UEF',
                          style:
                              Theme.of(context).textTheme.labelSmall?.copyWith(
                                    color: scheme.onSurfaceVariant,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: .8,
                                  )),
                      const SizedBox(height: 3),
                      Text(context.tr('home-greeting', {'name': firstName}),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context)
                              .textTheme
                              .titleLarge
                              ?.copyWith(fontWeight: FontWeight.w800)),
                    ],
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                  decoration: BoxDecoration(
                    color: cvReady
                        ? scheme.tertiaryContainer
                        : scheme.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(
                        cvReady
                            ? Icons.check_circle_rounded
                            : Icons.description_outlined,
                        size: 13,
                        color: cvReady
                            ? scheme.onTertiaryContainer
                            : scheme.onSurfaceVariant),
                    const SizedBox(width: 4),
                    Text(cvReady ? 'Sẵn sàng' : 'Tải CV',
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: cvReady
                                  ? scheme.onTertiaryContainer
                                  : scheme.onSurfaceVariant,
                              fontWeight: FontWeight.w800,
                            )),
                  ]),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(context.tr('home-confidence-dashboard'),
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: scheme.onSurfaceVariant,
                    )),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: _PracticeModeTile(
                    icon: Icons.mic_none_rounded,
                    title: 'Luyện phỏng vấn AI',
                    subtitle: 'Mô phỏng 1:1 STAR',
                    selected: true,
                    onTap: onStartInterview,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _PracticeModeTile(
                    icon: Icons.co_present_outlined,
                    title: context.tr('practice-presentation-studio'),
                    subtitle: 'Pitching dự án',
                    selected: false,
                    onTap: onStartPresentation,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              height: 42,
              child: FilledButton.icon(
                onPressed: onStartInterview,
                icon: const Icon(Icons.arrow_forward_rounded, size: 17),
                label: const Text('Bắt đầu luyện tập ngay'),
                style: FilledButton.styleFrom(
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PracticeModeTile extends StatelessWidget {
  const _PracticeModeTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: selected ? scheme.primary : scheme.surfaceContainerLow,
      borderRadius: BorderRadius.circular(13),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(13),
        child: SizedBox(
          height: 66,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Icon(icon,
                    size: 17,
                    color: selected ? scheme.onPrimary : scheme.primary),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style:
                            Theme.of(context).textTheme.labelMedium?.copyWith(
                                  color: selected
                                      ? scheme.onPrimary
                                      : scheme.onSurface,
                                  fontWeight: FontWeight.w800,
                                )),
                    Text(subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: selected
                                  ? scheme.onPrimary.withValues(alpha: .78)
                                  : scheme.onSurfaceVariant,
                              fontSize: 9,
                            )),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SectionHeading extends StatelessWidget {
  const _SectionHeading(
      {required this.title, required this.action, required this.onTap});
  final String title;
  final String action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Row(children: [
        Expanded(
            child: Text(title,
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800))),
        TextButton(onPressed: onTap, child: Text(action))
      ]);
}
