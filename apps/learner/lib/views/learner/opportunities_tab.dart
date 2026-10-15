import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';
import 'practice_setup_sheet.dart';

class OpportunitiesTab extends StatelessWidget {
  const OpportunitiesTab({
    required this.viewModel,
    required this.onPracticeReady,
    required this.onOpenNotifications,
    required this.unreadNotificationCount,
    required this.initials,
    required this.onOpenProfile,
    super.key,
  });
  final LearnerViewModel viewModel;
  final Future<void> Function() onPracticeReady;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: RefreshIndicator(
          onRefresh: viewModel.loadOpportunities,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: AppUi.pagePadding,
            children: [
              const SizedBox(height: 8),
              TextField(
                onChanged: viewModel.searchOpportunities,
                decoration: InputDecoration(
                  hintText: context.tr('jobs-search-placeholder'),
                  prefixIcon: const Icon(Icons.search_rounded),
                  suffixIcon: IconButton(
                      tooltip: context.tr('common-filter'),
                      onPressed: () =>
                          _showOpportunityFilters(context, viewModel),
                      icon: const Icon(Icons.tune_rounded)),
                ),
              ),
              const SizedBox(height: 10),
              Wrap(spacing: 8, children: [
                ChoiceChip(
                    label: Text(context.tr('jobs-filter-all')),
                    selected: viewModel.opportunityCategory.isEmpty,
                    onSelected: (_) => viewModel.setOpportunityCategory('')),
                ChoiceChip(
                    label: Text(context.tr('jobs-filter-marketing')),
                    selected: viewModel.opportunityCategory == 'marketing',
                    onSelected: (_) =>
                        viewModel.setOpportunityCategory('marketing')),
                ChoiceChip(
                    label: Text(context.tr('jobs-filter-technology')),
                    selected: viewModel.opportunityCategory == 'technology',
                    onSelected: (_) =>
                        viewModel.setOpportunityCategory('technology')),
                ChoiceChip(
                    label: Text(context.tr('jobs-filter-business')),
                    selected: viewModel.opportunityCategory == 'business',
                    onSelected: (_) =>
                        viewModel.setOpportunityCategory('business')),
              ]),
              const SizedBox(height: 16),
              if (viewModel.applications.isNotEmpty) ...[
                Card.outlined(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(context.tr('jobs-my-applications'),
                              style: Theme.of(context)
                                  .textTheme
                                  .titleMedium
                                  ?.copyWith(fontWeight: FontWeight.w800)),
                          const SizedBox(height: 10),
                          ...viewModel.applications.take(3).map((application) =>
                              ListTile(
                                contentPadding: EdgeInsets.zero,
                                leading: const Icon(
                                    Icons.assignment_turned_in_outlined),
                                title: Text(application.title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis),
                                subtitle: Text(application.organizationName),
                                trailing: Chip(label: Text(application.status)),
                              )),
                        ]),
                  ),
                ),
                const SizedBox(height: 16),
              ],
              if (viewModel.opportunitiesLoading)
                const Center(child: CircularProgressIndicator())
              else if (viewModel.opportunities.isEmpty)
                AppEmptyState(
                  icon: Icons.work_outline,
                  title: context.tr('jobs-empty-title'),
                  message: context.tr('jobs-empty-message'),
                )
              else
                ...viewModel.visibleOpportunities
                    .map((opportunity) => _OpportunityCard(
                          opportunity: opportunity,
                          viewModel: viewModel,
                          applied: viewModel.appliedOpportunityIds
                              .contains(opportunity.id),
                          onPracticeReady: onPracticeReady,
                        )),
              if (viewModel.error != null) ...[
                const SizedBox(height: 12),
                AppErrorState(
                  title: context.tr('common-something-went-wrong'),
                  retryLabel: context.tr('common-retry'),
                  message: viewModel.error!,
                  onRetry: viewModel.loadOpportunities,
                ),
              ],
            ],
          ),
        ),
      );
}

Future<void> _showOpportunityFilters(
    BuildContext context, LearnerViewModel viewModel) async {
  final options = <(String, String)>[
    (context.tr('jobs-filter-all'), ''),
    (context.tr('jobs-filter-marketing'), 'marketing'),
    (context.tr('jobs-filter-technology'), 'technology'),
    (context.tr('jobs-filter-business'), 'business'),
  ];
  await showModalBottomSheet<void>(
    context: context,
    useSafeArea: true,
    builder: (sheetContext) => Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  context.tr('common-filter'),
                  style: Theme.of(context)
                      .textTheme
                      .titleLarge
                      ?.copyWith(fontWeight: FontWeight.w800),
                ),
              ),
              IconButton(
                tooltip: context.tr('common-close'),
                onPressed: () => Navigator.of(sheetContext).pop(),
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ),
          const SizedBox(height: 4),
          ...options.map((option) {
            final selected = viewModel.opportunityCategory == option.$2;
            return ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 8),
              shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(AppUi.controlRadius)),
              selected: selected,
              leading: Icon(selected
                  ? Icons.radio_button_checked_rounded
                  : Icons.radio_button_unchecked_rounded),
              title: Text(option.$1),
              trailing: selected ? const Icon(Icons.check_rounded) : null,
              onTap: () {
                viewModel.setOpportunityCategory(option.$2);
                Navigator.of(sheetContext).pop();
              },
            );
          }),
        ],
      ),
    ),
  );
}

class _OpportunityCard extends StatelessWidget {
  const _OpportunityCard(
      {required this.opportunity,
      required this.viewModel,
      required this.applied,
      required this.onPracticeReady});
  final Opportunity opportunity;
  final LearnerViewModel viewModel;
  final bool applied;
  final Future<void> Function() onPracticeReady;

  @override
  Widget build(BuildContext context) => Card.outlined(
        margin: const EdgeInsets.only(bottom: 12),
        child: InkWell(
          borderRadius: BorderRadius.circular(AppUi.cardRadius),
          onTap: () => showModalBottomSheet<void>(
            context: context,
            isScrollControlled: true,
            useSafeArea: true,
            builder: (_) => _OpportunityDetailSheet(
              opportunity: opportunity,
              viewModel: viewModel,
              applied: applied,
              onPracticeReady: onPracticeReady,
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                CircleAvatar(
                  backgroundColor:
                      Theme.of(context).colorScheme.primaryContainer,
                  child: Text(opportunity.organizationName
                      .substring(0, 1)
                      .toUpperCase()),
                ),
                const SizedBox(width: 12),
                Expanded(
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                      Text(opportunity.title,
                          style: Theme.of(context)
                              .textTheme
                              .titleMedium
                              ?.copyWith(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 4),
                      Text(opportunity.organizationName,
                          style: Theme.of(context)
                              .textTheme
                              .bodyMedium
                              ?.copyWith(
                                  color: Theme.of(context)
                                      .colorScheme
                                      .onSurfaceVariant)),
                    ])),
                const Icon(Icons.chevron_right_rounded),
              ]),
              const SizedBox(height: 12),
              Text(opportunity.description,
                  maxLines: 2, overflow: TextOverflow.ellipsis),
              const SizedBox(height: 12),
              Wrap(spacing: 6, runSpacing: 6, children: [
                if (opportunity.workplace != null)
                  AppStatusChip(
                      label: opportunity.workplace!, icon: Icons.laptop_mac),
                if (opportunity.location != null)
                  AppStatusChip(
                      label: opportunity.location!,
                      icon: Icons.location_on_outlined),
                ...opportunity.requiredSkills
                    .take(3)
                    .map((skill) => AppStatusChip(label: skill)),
              ]),
              const SizedBox(height: 12),
              Text(
                  applied
                      ? context.tr('jobs-applied-hint')
                      : context.tr('jobs-open-details-hint'),
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      color: Theme.of(context).colorScheme.primary,
                      fontWeight: FontWeight.w700)),
            ]),
          ),
        ),
      );
}

class _OpportunityDetailSheet extends StatefulWidget {
  const _OpportunityDetailSheet(
      {required this.opportunity,
      required this.viewModel,
      required this.applied,
      required this.onPracticeReady});
  final Opportunity opportunity;
  final LearnerViewModel viewModel;
  final bool applied;
  final Future<void> Function() onPracticeReady;

  @override
  State<_OpportunityDetailSheet> createState() =>
      _OpportunityDetailSheetState();
}

class _OpportunityDetailSheetState extends State<_OpportunityDetailSheet> {
  bool _matching = false;

  Future<void> _matchCv() async {
    setState(() => _matching = true);
    final result = await widget.viewModel.uploadAndMatchCv(widget.opportunity);
    if (!mounted) return;
    setState(() => _matching = false);
    if (result == null) return;
    if (result.status != 'SUCCEEDED' || result.score == null) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(result.status == 'FAILED'
            ? 'Chưa thể phân tích CV. Hãy thử lại sau.'
            : 'CV vẫn đang được phân tích. Hãy mở lại và thử lại sau ít phút.'),
      ));
      return;
    }
    final shouldPractice = await showDialog<bool>(
            context: context,
            builder: (_) => _MatchResultDialog(result: result)) ??
        false;
    if (!shouldPractice || !mounted) return;
    final practiceLanguage =
        Localizations.localeOf(context).languageCode == 'en' ? 'en' : 'vi';
    final config =
        await Navigator.of(context).push<PracticeConfig>(MaterialPageRoute(
            builder: (_) => PracticeSetupSheet(
                  document: result.document,
                  interviewDocument: result.document,
                  initialLanguage: practiceLanguage,
                )));
    if (config == null || !mounted) return;
    Navigator.of(context).pop();
    await widget.viewModel.startPracticeFromMatch(result, config);
    if (mounted && widget.viewModel.practiceSession != null) {
      await widget.onPracticeReady();
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
        child: SingleChildScrollView(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Center(
              child: Container(
                  width: 36,
                  height: 4,
                  decoration: BoxDecoration(
                      color: scheme.outlineVariant,
                      borderRadius: BorderRadius.circular(8)))),
          const SizedBox(height: 20),
          Text(widget.opportunity.title,
              style: Theme.of(context)
                  .textTheme
                  .headlineSmall
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          Text(widget.opportunity.organizationName,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: scheme.primary, fontWeight: FontWeight.w700)),
          const SizedBox(height: 16),
          Wrap(spacing: 8, runSpacing: 8, children: [
            if (widget.opportunity.workplace != null)
              AppStatusChip(
                  label: widget.opportunity.workplace!, icon: Icons.laptop_mac),
            if (widget.opportunity.location != null)
              AppStatusChip(
                  label: widget.opportunity.location!,
                  icon: Icons.location_on_outlined),
          ]),
          const SizedBox(height: 22),
          Text(context.tr('jobs-about-role'),
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 8),
          Text(widget.opportunity.description,
              style: Theme.of(context)
                  .textTheme
                  .bodyLarge
                  ?.copyWith(height: 1.45)),
          const SizedBox(height: 22),
          Text(context.tr('jobs-required-skills'),
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 8),
          if (widget.opportunity.requiredSkills.isEmpty)
            Text(context.tr('jobs-no-required-skills'))
          else
            Wrap(
                spacing: 8,
                runSpacing: 8,
                children: widget.opportunity.requiredSkills
                    .map((skill) => Chip(
                        avatar: const Icon(Icons.check, size: 16),
                        label: Text(skill)))
                    .toList()),
          if (widget.opportunity.preferredSkills.isNotEmpty) ...[
            const SizedBox(height: 18),
            Text(context.tr('jobs-preferred-skills'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            Wrap(
                spacing: 8,
                runSpacing: 8,
                children: widget.opportunity.preferredSkills
                    .map((skill) => Chip(label: Text(skill)))
                    .toList()),
          ],
          const SizedBox(height: 26),
          FilledButton.icon(
            onPressed: _matching ? null : _matchCv,
            icon: _matching
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.analytics_outlined),
            label: Text(
                context.tr(_matching ? 'jobs-matching' : 'jobs-add-cv-match')),
          ),
          const SizedBox(height: 10),
          SizedBox(
              width: double.infinity,
              child: widget.applied
                  ? OutlinedButton.icon(
                      onPressed: null,
                      icon: const Icon(Icons.check),
                      label: Text(context.tr('jobs-application-sent')))
                  : OutlinedButton.icon(
                      onPressed: () async {
                        await widget.viewModel
                            .applyToOpportunity(widget.opportunity.id);
                        if (!context.mounted) return;
                        Navigator.of(context).pop();
                      },
                      icon: const Icon(Icons.send_outlined),
                      label: Text(context.tr('jobs-apply-without-interview')))),
        ])),
      ),
    );
  }
}

class _MatchResultDialog extends StatelessWidget {
  const _MatchResultDialog({required this.result});
  final CvMatchResult result;

  @override
  Widget build(BuildContext context) {
    final eligible = result.eligibleForInterview;
    final scheme = Theme.of(context).colorScheme;
    return AlertDialog(
      icon: Icon(
          eligible
              ? Icons.auto_awesome_rounded
              : Icons.tips_and_updates_outlined,
          color: eligible ? scheme.primary : scheme.tertiary,
          size: 32),
      title: Text(
          context.tr(eligible ? 'jobs-strong-match' : 'jobs-keep-improving')),
      content: SingleChildScrollView(
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Center(
            child: Text('${result.score!.toStringAsFixed(0)}%',
                style: Theme.of(context).textTheme.displaySmall?.copyWith(
                    color: eligible ? scheme.primary : scheme.tertiary,
                    fontWeight: FontWeight.w900))),
        Center(
            child: Text(context.tr('jobs-compatibility-score'),
                style: Theme.of(context).textTheme.bodySmall)),
        const SizedBox(height: 18),
        if (result.scoreBreakdown.isNotEmpty)
          Wrap(spacing: 6, runSpacing: 6, children: [
            Chip(
                label: Text(context.tr('jobs-score-required', {
              'score':
                  result.scoreBreakdown['requiredSkills']?.toStringAsFixed(0) ??
                      0,
              'weight':
                  result.weights['requiredSkills']?.toStringAsFixed(0) ?? 0
            }))),
            Chip(
                label: Text(context.tr('jobs-score-preferred', {
              'score': result.scoreBreakdown['preferredSkills']
                      ?.toStringAsFixed(0) ??
                  0,
              'weight':
                  result.weights['preferredSkills']?.toStringAsFixed(0) ?? 0
            }))),
            Chip(
                label: Text(context.tr('jobs-score-context', {
              'score':
                  result.scoreBreakdown['roleContext']?.toStringAsFixed(0) ?? 0,
              'weight': result.weights['roleContext']?.toStringAsFixed(0) ?? 0
            }))),
          ]),
        if (result.scoreBreakdown.isNotEmpty) const SizedBox(height: 12),
        Text(context.tr(
            eligible ? 'jobs-eligible-message' : 'jobs-below-threshold-message',
            {'threshold': result.threshold.toStringAsFixed(0)})),
        if (result.matchedRequiredSkills.isNotEmpty) ...[
          const SizedBox(height: 14),
          Text(context.tr('jobs-matched-skills'),
              style: Theme.of(context)
                  .textTheme
                  .labelLarge
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          Wrap(
              spacing: 6,
              children: result.matchedRequiredSkills
                  .map((skill) => Chip(
                      label: Text(skill),
                      avatar: const Icon(Icons.check, size: 16)))
                  .toList()),
        ],
        if (result.evidence.isNotEmpty) ...[
          const SizedBox(height: 14),
          Text(context.tr('jobs-cv-evidence'),
              style: Theme.of(context)
                  .textTheme
                  .labelLarge
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          for (final item in result.evidence)
            Card(
              color: scheme.surfaceContainerLow,
              child: ListTile(
                dense: true,
                leading: const Icon(Icons.format_quote_rounded),
                title: Text(item.skill),
                subtitle: Text('“${item.excerpt}”',
                    maxLines: 4, overflow: TextOverflow.ellipsis),
              ),
            ),
        ],
        if (result.missingRequiredSkills.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text(context.tr('jobs-missing-skills'),
              style: Theme.of(context)
                  .textTheme
                  .labelLarge
                  ?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          Wrap(
              spacing: 6,
              children: result.missingRequiredSkills
                  .map((skill) => Chip(label: Text(skill)))
                  .toList()),
        ],
      ])),
      actions: [
        TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(context.tr('common-close'))),
        if (eligible)
          FilledButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: Text(context.tr('jobs-choose-practice-mode'))),
      ],
    );
  }
}
