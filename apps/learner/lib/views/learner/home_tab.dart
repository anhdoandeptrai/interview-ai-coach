import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class HomeTab extends StatelessWidget {
  const HomeTab({
    required this.viewModel,
    required this.profile,
    required this.onStartInterview,
    required this.onStartPresentation,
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
  final VoidCallback onOpenPractice;
  final VoidCallback onOpenJobs;
  final VoidCallback onOpenProfile;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;

  @override
  Widget build(BuildContext context) {
    final firstName = profile.displayName.trim().split(RegExp(r'\s+')).first;
    final completed = viewModel.history
        .where((session) => session.status == 'COMPLETED')
        .toList();
    final now = DateTime.now();
    final monday = DateTime(now.year, now.month, now.day)
        .subtract(Duration(days: now.weekday - 1));
    final days = List.generate(7, (index) => monday.add(Duration(days: index)));
    final activeDates = completed
        .where((session) => session.createdAt != null)
        .map((session) {
          final date = session.createdAt!.toLocal();
          return DateTime(date.year, date.month, date.day);
        })
        .where((date) =>
            !date.isBefore(monday) &&
            date.isBefore(monday.add(const Duration(days: 7))))
        .toSet();
    final weekSessions = completed.where((session) {
      final date = session.createdAt?.toLocal();
      return date != null &&
          !date.isBefore(monday) &&
          date.isBefore(monday.add(const Duration(days: 7)));
    }).length;
    final featured = viewModel.visibleOpportunities.isEmpty
        ? null
        : viewModel.visibleOpportunities.first;
    final topLearners = viewModel.publicLeaderboard.take(3).toList();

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
          padding: const EdgeInsets.fromLTRB(14, 8, 14, 18),
          children: [
            _WelcomeCard(
              firstName: firstName,
              cvReady:
                  viewModel.cvDocuments.any((item) => item.status == 'READY'),
              onStartInterview: onStartInterview,
              onStartPresentation: onStartPresentation,
            ),
            const SizedBox(height: 10),
            _WeeklyRhythm(
              activeDates: activeDates,
              weekDays: days,
              completedThisWeek: weekSessions,
            ),
            const SizedBox(height: 14),
            _FeaturedOpportunity(
              opportunity: featured,
              onOpen: onOpenJobs,
              onPractice: onStartInterview,
            ),
            const SizedBox(height: 13),
            _Leaderboard(
              entries: topLearners,
              onSeeAll: onOpenPractice,
              onSelect: (entry) => _showLearnerProfile(context, entry),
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
      builder: (_) =>
          PublicLearnerProfileDialog(viewModel: viewModel, entry: entry),
    );
  }
}

class _WelcomeCard extends StatelessWidget {
  const _WelcomeCard({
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
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE9ECF2)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x080F172A),
            blurRadius: 12,
            offset: Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.tr('home-brand-label'),
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                            letterSpacing: .65,
                            fontSize: 9,
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      context.tr('home-greeting', {'name': firstName}),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            fontFamily:
                                'packages/interview_mobile_ui/SpaceGrotesk',
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                  ],
                ),
              ),
              _StatusChip(
                icon: cvReady ? Icons.check_circle_rounded : Icons.info_outline,
                label: cvReady
                    ? context.tr('practice-flow-document-ready')
                    : context.tr('home-add-cv'),
                color: cvReady ? const Color(0xFF15803D) : scheme.primary,
                background:
                    cvReady ? const Color(0xFFECFDF3) : const Color(0xFFEFF4FF),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _ModeCard(
                  title: context.tr('home-practice-interview-title'),
                  subtitle: context.tr('home-practice-interview-subtitle'),
                  icon: Icons.mic_none_rounded,
                  onTap: onStartInterview,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _ModeCard(
                  title: context.tr('home-practice-presentation'),
                  subtitle: context.tr('home-practice-presentation-subtitle'),
                  icon: Icons.co_present_outlined,
                  onTap: onStartPresentation,
                ),
              ),
            ],
          ),
          const SizedBox(height: 9),
          SizedBox(
            width: double.infinity,
            height: 42,
            child: FilledButton(
              onPressed: onStartInterview,
              style: FilledButton.styleFrom(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(context.tr('practice-start-session')),
                  const SizedBox(width: 6),
                  const Icon(Icons.arrow_forward_rounded, size: 17),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ModeCard extends StatelessWidget {
  const _ModeCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final Future<void> Function() onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: const Color(0xFFF7F8FA),
      borderRadius: BorderRadius.circular(13),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(13),
        child: SizedBox(
          height: 76,
          child: Padding(
            padding: const EdgeInsets.all(9),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Icon(icon, size: 18, color: scheme.primary),
                    const Spacer(),
                    Icon(Icons.arrow_forward_rounded,
                        size: 14, color: scheme.onSurfaceVariant),
                  ],
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                            color: const Color(0xFF1F2937),
                            fontSize: 11,
                            height: 1.15,
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                            fontSize: 9,
                          ),
                    ),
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

class _StatusChip extends StatelessWidget {
  const _StatusChip({
    required this.icon,
    required this.label,
    required this.color,
    required this.background,
  });

  final IconData icon;
  final String label;
  final Color color;
  final Color background;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(99),
          border: Border.all(color: color.withValues(alpha: .12)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 12, color: color),
            const SizedBox(width: 4),
            Text(label,
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: color,
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                    )),
          ],
        ),
      );
}

class _WeeklyRhythm extends StatelessWidget {
  const _WeeklyRhythm({
    required this.activeDates,
    required this.weekDays,
    required this.completedThisWeek,
  });

  final Set<DateTime> activeDates;
  final List<DateTime> weekDays;
  final int completedThisWeek;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final weekdayLabels = Localizations.localeOf(context).languageCode == 'en'
        ? const ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
        : const ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE9ECF2)),
      ),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: const Color(0xFFEFF4FF),
              borderRadius: BorderRadius.circular(9),
            ),
            child: Icon(Icons.calendar_today_rounded,
                size: 16, color: scheme.primary),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(context.tr('home-week-title'),
                    style: Theme.of(context).textTheme.labelLarge?.copyWith(
                          fontWeight: FontWeight.w800,
                          fontSize: 11,
                        )),
                Text(
                    context.tr('home-week-activity-count', {
                      'count': completedThisWeek,
                      'days': activeDates.length,
                    }),
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: scheme.onSurfaceVariant,
                          fontSize: 9,
                        )),
              ],
            ),
          ),
          const SizedBox(width: 3),
          for (var index = 0; index < weekDays.length; index++) ...[
            if (index > 0) const SizedBox(width: 3),
            _DayDot(
              label: weekdayLabels[index],
              active: activeDates.contains(DateTime(weekDays[index].year,
                  weekDays[index].month, weekDays[index].day)),
              today: _sameDay(weekDays[index], DateTime.now()),
            ),
          ],
        ],
      ),
    );
  }

  bool _sameDay(DateTime a, DateTime b) =>
      a.year == b.year && a.month == b.month && a.day == b.day;
}

class _DayDot extends StatelessWidget {
  const _DayDot(
      {required this.label, required this.active, required this.today});

  final String label;
  final bool active;
  final bool today;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: 22,
      height: 22,
      decoration: BoxDecoration(
        color: active ? scheme.primary : const Color(0xFFF1F3F6),
        shape: BoxShape.circle,
        border:
            today ? Border.all(color: const Color(0xFFBFDBFE), width: 2) : null,
      ),
      alignment: Alignment.center,
      child: Text(
        label,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
              color: active ? Colors.white : scheme.onSurfaceVariant,
              fontSize: 7,
              fontWeight: FontWeight.w700,
            ),
      ),
    );
  }
}

class _FeaturedOpportunity extends StatelessWidget {
  const _FeaturedOpportunity({
    required this.opportunity,
    required this.onOpen,
    required this.onPractice,
  });

  final Opportunity? opportunity;
  final VoidCallback onOpen;
  final Future<void> Function() onPractice;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    if (opportunity == null) {
      return _SimpleCard(
        child: ListTile(
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 11, vertical: 1),
          leading: const _CompanyMark(label: 'UEF'),
          title: Text(context.tr('home-no-new-roles')),
          subtitle: Text(context.tr('home-jobs-hint')),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: onOpen,
        ),
      );
    }
    final job = opportunity!;
    final initials = job.organizationName.trim().isEmpty
        ? 'U'
        : job.organizationName.trim().substring(0, 1).toUpperCase();
    return _SimpleCard(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(10, 9, 9, 9),
        child: Row(
          children: [
            _CompanyMark(label: initials),
            const SizedBox(width: 8),
            Expanded(
              child: InkWell(
                onTap: onOpen,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(job.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelLarge?.copyWith(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                            )),
                    const SizedBox(height: 3),
                    Text(job.organizationName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                              fontSize: 9,
                            )),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 6),
            TextButton.icon(
              onPressed: onPractice,
              style: TextButton.styleFrom(
                minimumSize: const Size(54, 34),
                padding: const EdgeInsets.symmetric(horizontal: 7),
                backgroundColor: const Color(0xFFEFF4FF),
                foregroundColor: scheme.primary,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(9)),
              ),
              icon: const Icon(Icons.arrow_forward_rounded, size: 13),
              label: Text(context.tr('nav-practice'),
                  style: const TextStyle(fontSize: 10)),
            ),
          ],
        ),
      ),
    );
  }
}

class _CompanyMark extends StatelessWidget {
  const _CompanyMark({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: 38,
      height: 38,
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(11),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      alignment: Alignment.center,
      child: Text(label,
          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: scheme.primary,
                fontWeight: FontWeight.w800,
              )),
    );
  }
}

class _Leaderboard extends StatelessWidget {
  const _Leaderboard({
    required this.entries,
    required this.onSeeAll,
    required this.onSelect,
  });

  final List<PublicLeaderboardEntry> entries;
  final VoidCallback onSeeAll;
  final ValueChanged<PublicLeaderboardEntry> onSelect;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return _SimpleCard(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(11, 10, 11, 7),
        child: Column(
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(context.tr('home-leaderboard-title'),
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                            fontSize: 11,
                          )),
                ),
                TextButton(
                  onPressed: onSeeAll,
                  style: TextButton.styleFrom(
                    minimumSize: const Size(44, 32),
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                  ),
                  child: Text(context.tr('home-leaderboard-view-all'),
                      style: const TextStyle(fontSize: 10)),
                ),
              ],
            ),
            if (entries.isEmpty)
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading:
                    Icon(Icons.emoji_events_outlined, color: scheme.primary),
                title: Text(context.tr('home-ranking-warming-up')),
                subtitle: Text(context.tr('home-ranking-hint')),
                dense: true,
              )
            else
              for (var index = 0; index < entries.length; index++)
                _LeaderboardRow(
                  entry: entries[index],
                  index: index,
                  onTap: () => onSelect(entries[index]),
                ),
          ],
        ),
      ),
    );
  }
}

class _LeaderboardRow extends StatelessWidget {
  const _LeaderboardRow({
    required this.entry,
    required this.index,
    required this.onTap,
  });

  final PublicLeaderboardEntry entry;
  final int index;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final color = switch (index) {
      0 => const Color(0xFFD99B21),
      1 => const Color(0xFF7B8794),
      _ => const Color(0xFF9C6B45),
    };
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
        child: Row(
          children: [
            SizedBox(
              width: 18,
              child:
                  Icon(Icons.workspace_premium_rounded, size: 15, color: color),
            ),
            const SizedBox(width: 6),
            CircleAvatar(
              radius: 14,
              backgroundColor: const Color(0xFFE9EEF8),
              child: Text(
                entry.displayName.trim().isEmpty
                    ? '?'
                    : entry.displayName.trim()[0].toUpperCase(),
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: scheme.primary,
                      fontWeight: FontWeight.w800,
                    ),
              ),
            ),
            const SizedBox(width: 7),
            Expanded(
              child: Text(entry.displayName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                      )),
            ),
            Text(
              context.tr('home-points', {'value': entry.averageScore.round()}),
              style: Theme.of(context).textTheme.labelLarge?.copyWith(
                    color: scheme.primary,
                    fontFamily: 'packages/interview_mobile_ui/JetBrainsMono',
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                  ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SimpleCard extends StatelessWidget {
  const _SimpleCard({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFE9ECF2)),
          boxShadow: const [
            BoxShadow(
              color: Color(0x070F172A),
              blurRadius: 8,
              offset: Offset(0, 2),
            ),
          ],
        ),
        child: child,
      );
}

class PublicLearnerProfileDialog extends StatefulWidget {
  const PublicLearnerProfileDialog(
      {required this.viewModel, required this.entry, super.key});
  final LearnerViewModel viewModel;
  final PublicLeaderboardEntry entry;

  @override
  State<PublicLearnerProfileDialog> createState() =>
      _PublicLearnerProfileDialogState();
}

class _PublicLearnerProfileDialogState
    extends State<PublicLearnerProfileDialog> {
  late final Future<PublicLearnerProfile> _profile;

  @override
  void initState() {
    super.initState();
    _profile = widget.viewModel.publicLearnerProfile(widget.entry.id);
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        scrollable: true,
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
                          label: Text('#${profile.rank ?? widget.entry.rank}')),
                      Chip(
                          label: Text(context.tr('home-points', {
                        'value':
                            (profile.averageScore ?? widget.entry.averageScore)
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
                      Text(profile.cv!.filename,
                          maxLines: 1, overflow: TextOverflow.ellipsis),
                  ],
                ),
              );
            },
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(context.tr('common-close')),
          ),
        ],
      );
}
