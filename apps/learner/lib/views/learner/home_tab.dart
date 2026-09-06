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
    final scheme = Theme.of(context).colorScheme;
    final firstName = profile.displayName.split(' ').first;
    final completed =
        viewModel.history.where((item) => item.status == 'COMPLETED').length;
    final latest = viewModel.history.take(2).toList();
    final top = viewModel.publicLeaderboard.take(3).toList();
    return SafeArea(
      child: RefreshIndicator(
        onRefresh: () async => Future.wait([
          viewModel.loadHistory(),
          viewModel.loadPublicLeaderboard(),
          viewModel.loadConversations(),
        ]),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: AppUi.pagePadding,
          children: [
            Row(
              children: [
                Image.asset('assets/brand/logo-horizontal.png',
                    width: 144, height: 48, fit: BoxFit.contain),
                const Spacer(),
                IconButton(
                  tooltip: context.tr('common-notifications'),
                  onPressed: onOpenNotifications,
                  icon: Badge(
                    isLabelVisible: unreadNotificationCount > 0,
                    label: Text('$unreadNotificationCount'),
                    child: const Icon(Icons.notifications_none_rounded),
                  ),
                ),
                InkWell(
                  borderRadius: BorderRadius.circular(24),
                  onTap: onOpenProfile,
                  child: CircleAvatar(
                    radius: 18,
                    backgroundColor: scheme.primaryContainer,
                    child: Text(initials,
                        style: TextStyle(
                            color: scheme.onPrimaryContainer,
                            fontWeight: FontWeight.w700)),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(context.tr('home-greeting', {'name': firstName}),
                style: Theme.of(context)
                    .textTheme
                    .headlineMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text(context.tr('home-confidence-dashboard'),
                style: Theme.of(context)
                    .textTheme
                    .bodyLarge
                    ?.copyWith(color: scheme.onSurfaceVariant)),
            const SizedBox(height: 20),
            SizedBox(
              height: 178,
              child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                        child: _PracticeModeCard(
                            title: context.tr('practice-interview-camera'),
                            description:
                                context.tr('practice-interview-description'),
                            icon: Icons.person_search_outlined,
                            color: scheme.primaryContainer,
                            foreground: scheme.onPrimaryContainer,
                            onTap: onStartInterview)),
                    const SizedBox(width: 10),
                    Expanded(
                        child: _PracticeModeCard(
                            title: context.tr('practice-presentation-studio'),
                            description:
                                context.tr('practice-presentation-description'),
                            icon: Icons.slideshow_outlined,
                            color: scheme.tertiaryContainer,
                            foreground: scheme.onTertiaryContainer,
                            onTap: onStartPresentation)),
                  ]),
            ),
            const SizedBox(height: 16),
            Row(children: [
              Expanded(
                  child: _Metric(
                      label: context.tr('home-completed'),
                      value: '$completed',
                      icon: Icons.task_alt_outlined)),
              const SizedBox(width: 10),
              Expanded(
                  child: _Metric(
                      label: context.tr('nav-inbox'),
                      value: '${viewModel.conversations.length}',
                      icon: Icons.forum_outlined)),
              const SizedBox(width: 10),
              Expanded(
                  child: _Metric(
                      label: context.tr('home-cvs'),
                      value: '${viewModel.cvDocuments.length}',
                      icon: Icons.description_outlined)),
            ]),
            const SizedBox(height: 24),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: scheme.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: scheme.outlineVariant),
              ),
              child: Row(children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                      color: scheme.primaryContainer,
                      borderRadius: BorderRadius.circular(16)),
                  child: Icon(Icons.local_fire_department_outlined,
                      color: scheme.primary),
                ),
                const SizedBox(width: 12),
                Expanded(
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                      Text(context.tr('home-momentum-title'),
                          style: Theme.of(context)
                              .textTheme
                              .titleSmall
                              ?.copyWith(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 3),
                      Text(context.tr('home-momentum-hint'),
                          style: Theme.of(context)
                              .textTheme
                              .bodySmall
                              ?.copyWith(color: scheme.onSurfaceVariant)),
                    ])),
                Text(context.tr('home-momentum-sessions', {'count': completed}),
                    style: TextStyle(
                        color: scheme.primary, fontWeight: FontWeight.w800)),
              ]),
            ),
            const SizedBox(height: 24),
            _SectionHeading(
                title: context.tr('home-your-progress'),
                action: context.tr('home-view-practice'),
                onTap: onOpenPractice),
            const SizedBox(height: 10),
            if (latest.isEmpty)
              AppEmptyState(
                  icon: Icons.insights_outlined,
                  title: context.tr('home-first-win'),
                  message: context.tr('home-first-win-hint'))
            else
              ...latest.map((session) => Card.outlined(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      leading: CircleAvatar(
                          child: Text(
                              session.evaluation?.score?.toString() ?? '—')),
                      title: Text(session.questionSet.title,
                          maxLines: 1, overflow: TextOverflow.ellipsis),
                      subtitle: Text(session.evaluation?.summary ??
                          context.tr('home-session-status',
                              {'status': session.status.toLowerCase()})),
                    ),
                  )),
            const SizedBox(height: 14),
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
              SizedBox(
                height: 138,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: top.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (context, index) {
                    final entry = top[index];
                    return SizedBox(
                      width: 164,
                      child: Card.outlined(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(20),
                          onTap: () => _showLearnerProfile(context, entry),
                          child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(children: [
                                    CircleAvatar(
                                        radius: 17,
                                        backgroundColor:
                                            scheme.primaryContainer,
                                        child: Text('#${entry.rank}',
                                            style: TextStyle(
                                                color:
                                                    scheme.onPrimaryContainer,
                                                fontSize: 11,
                                                fontWeight: FontWeight.w800))),
                                    const Spacer(),
                                    Text(
                                        context.tr('home-points', {
                                          'value': entry.averageScore.round()
                                        }),
                                        style: TextStyle(
                                            color: scheme.primary,
                                            fontWeight: FontWeight.w800)),
                                  ]),
                                  const SizedBox(height: 10),
                                  Text(entry.displayName,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                          fontWeight: FontWeight.w800)),
                                  const SizedBox(height: 3),
                                  Text(
                                      context.tr('home-completed-practices',
                                          {'count': entry.completedSessions}),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodySmall
                                          ?.copyWith(
                                              color: scheme.onSurfaceVariant)),
                                ]),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            const SizedBox(height: 14),
            _SectionHeading(
                title: context.tr('home-career-opportunities'),
                action: context.tr('home-browse-jobs'),
                onTap: onOpenJobs),
            const SizedBox(height: 10),
            Card.outlined(
                child: ListTile(
                    leading: const Icon(Icons.work_outline),
                    title: Text(viewModel.opportunities.isEmpty
                        ? context.tr('home-no-new-roles')
                        : context.tr('home-roles-available',
                            {'count': viewModel.opportunities.length})),
                    subtitle: Text(context.tr('home-jobs-hint')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: onOpenJobs)),
            const SizedBox(height: 16),
            Card.outlined(
                child: ListTile(
                    leading: const Icon(Icons.person_outline),
                    title: Text(context.tr('home-complete-profile')),
                    subtitle: Text(context.tr('home-profile-hint')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: onOpenProfile)),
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

class _PracticeModeCard extends StatelessWidget {
  const _PracticeModeCard({
    required this.title,
    required this.description,
    required this.icon,
    required this.color,
    required this.foreground,
    required this.onTap,
  });

  final String title;
  final String description;
  final IconData icon;
  final Color color;
  final Color foreground;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Card(
        color: color,
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(icon, color: foreground, size: 28),
              const Spacer(),
              Text(title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      color: foreground, fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text(description,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context)
                      .textTheme
                      .labelSmall
                      ?.copyWith(color: foreground.withValues(alpha: .78))),
              const SizedBox(height: 10),
              Text(context.tr('practice-start'),
                  style: TextStyle(
                      color: foreground, fontWeight: FontWeight.w800)),
            ]),
          ),
        ),
      );
}

class _Metric extends StatelessWidget {
  const _Metric({required this.label, required this.value, required this.icon});
  final String label;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) => Card.outlined(
      child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
          child: Column(children: [
            Icon(icon, size: 20),
            const SizedBox(height: 6),
            Text(value,
                style:
                    const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
            Text(label,
                style: Theme.of(context).textTheme.labelSmall,
                overflow: TextOverflow.ellipsis)
          ])));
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
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.w800))),
        TextButton(onPressed: onTap, child: Text(action))
      ]);
}
