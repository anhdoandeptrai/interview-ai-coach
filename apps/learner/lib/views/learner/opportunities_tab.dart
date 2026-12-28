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
    required this.onStartPractice,
    required this.onOpenNotifications,
    required this.unreadNotificationCount,
    required this.initials,
    required this.onOpenProfile,
    super.key,
  });
  final LearnerViewModel viewModel;
  final Future<void> Function() onPracticeReady;
  final Future<void> Function() onStartPractice;
  final Future<void> Function() onOpenNotifications;
  final int unreadNotificationCount;
  final String initials;
  final VoidCallback onOpenProfile;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final topPad = MediaQuery.paddingOf(context).top;

    return RefreshIndicator(
      onRefresh: () async => Future.wait([
        viewModel.loadOpportunities(),
        viewModel.loadApplications(),
      ]),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.only(
          bottom: AppUi.bottomContentPadding(context),
        ),
        children: [
          Container(
            padding: EdgeInsets.fromLTRB(20, topPad + 16, 20, 16),
            decoration: BoxDecoration(
              color: scheme.surface,
              border: Border(
                bottom: BorderSide(
                  color: dark
                      ? scheme.outlineVariant.withValues(alpha: .35)
                      : const Color(0xFFE6ECF2),
                ),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  context.tr('jobs-page-title'),
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        fontFamily:
                            'packages/interview_mobile_ui/SpaceGrotesk',
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -.35,
                      ),
                ),
                const SizedBox(height: 14),
                TextField(
                  onChanged: viewModel.searchOpportunities,
                  decoration: InputDecoration(
                    hintText: context.tr('jobs-search-placeholder'),
                    hintStyle: TextStyle(
                      color: scheme.onSurfaceVariant,
                      fontSize: 14,
                    ),
                    prefixIcon: Icon(Icons.search_rounded,
                        size: 20, color: scheme.onSurfaceVariant),
                    suffixIcon: Stack(
                      alignment: Alignment.center,
                      children: [
                        IconButton(
                          tooltip: context.tr('common-filter'),
                          onPressed: () =>
                              _showOpportunityFilters(context, viewModel),
                          icon: Icon(Icons.tune_rounded,
                              size: 20, color: scheme.onSurface),
                        ),
                        if (viewModel.opportunityCategory.isNotEmpty)
                          Positioned(
                            top: 11,
                            right: 11,
                            child: Container(
                              width: 7,
                              height: 7,
                              decoration: BoxDecoration(
                                color: scheme.primary,
                                shape: BoxShape.circle,
                              ),
                            ),
                          ),
                      ],
                    ),
                    contentPadding: const EdgeInsets.symmetric(
                        horizontal: 14, vertical: 13),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide.none,
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide:
                          BorderSide(color: scheme.primary, width: 1.3),
                    ),
                    fillColor: dark
                        ? scheme.surfaceContainerHigh
                        : const Color(0xFFF3F5F9),
                    filled: true,
                  ),
                ),
                const SizedBox(height: 12),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _OpportunityFilterChip(
                        label: context.tr('jobs-filter-all'),
                        selected: viewModel.opportunityCategory.isEmpty,
                        onTap: () => viewModel.setOpportunityCategory(''),
                      ),
                      _OpportunityFilterChip(
                        label: context.tr('jobs-filter-marketing'),
                        selected: viewModel.opportunityCategory == 'marketing',
                        onTap: () =>
                            viewModel.setOpportunityCategory('marketing'),
                      ),
                      _OpportunityFilterChip(
                        label: context.tr('jobs-filter-technology'),
                        selected: viewModel.opportunityCategory == 'technology',
                        onTap: () =>
                            viewModel.setOpportunityCategory('technology'),
                      ),
                      _OpportunityFilterChip(
                        label: context.tr('jobs-filter-business'),
                        selected: viewModel.opportunityCategory == 'business',
                        onTap: () =>
                            viewModel.setOpportunityCategory('business'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (viewModel.applications.isNotEmpty) ...[
                  _ApplicationsSummary(applications: viewModel.applications),
                  const SizedBox(height: 14),
                ],
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          context.tr('jobs-matches-title'),
                          style:
                              Theme.of(context).textTheme.labelLarge?.copyWith(
                                    color: scheme.onSurfaceVariant,
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                        ),
                      ),
                      if (!viewModel.opportunitiesLoading &&
                          viewModel.visibleOpportunities.isNotEmpty)
                        Text(
                          '${viewModel.visibleOpportunities.length}',
                          style: TextStyle(
                            fontFamily: AppUi.dataFontFamily,
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                if (viewModel.opportunitiesLoading)
                  AppLoadingList(label: context.tr('common-loading-content'))
                else if (viewModel.opportunities.isEmpty ||
                    viewModel.visibleOpportunities.isEmpty)
                  AppEmptyState(
                    icon: Icons.work_outline_rounded,
                    title: context.tr('jobs-empty-title'),
                    message: context.tr('jobs-empty-message'),
                  )
                else
                  ...viewModel.visibleOpportunities.map(
                    (opportunity) => AppReveal(
                      key: ValueKey('opportunity-${opportunity.id}'),
                      child: _OpportunityCard(
                        opportunity: opportunity,
                        viewModel: viewModel,
                        applied: viewModel.appliedOpportunityIds
                            .contains(opportunity.id),
                        onPracticeReady: onPracticeReady,
                        onStartPractice: onStartPractice,
                      ),
                    ),
                  ),
                if (viewModel.error != null) ...[
                  const SizedBox(height: 12),
                  AppErrorState(
                    title: context.tr('common-something-went-wrong'),
                    retryLabel: context.tr('common-retry'),
                    message: AppLocalizations.of(context)
                        .errorMessage(viewModel.error),
                    onRetry: viewModel.loadOpportunities,
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _OpportunityFilterChip extends StatelessWidget {
  const _OpportunityFilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final selectedBg = dark ? scheme.primary : const Color(0xFF0F172A);
    final selectedFg = dark ? scheme.onPrimary : Colors.white;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: selected,
        showCheckmark: false,
        onSelected: (_) => onTap(),
        backgroundColor:
            dark ? scheme.surfaceContainerHigh : const Color(0xFFF3F5F9),
        selectedColor: selectedBg,
        side: BorderSide.none,
        labelStyle: Theme.of(context).textTheme.labelMedium?.copyWith(
              color: selected ? selectedFg : scheme.onSurfaceVariant,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
            ),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        visualDensity: VisualDensity.compact,
      ),
    );
  }
}

class _ApplicationsSummary extends StatelessWidget {
  const _ApplicationsSummary({required this.applications});
  final List<LearnerApplication> applications;

  @override
  Widget build(BuildContext context) {
    final application = applications.first;
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return AppSurfaceCard(
      padding: EdgeInsets.zero,
      radius: 14,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              width: 3.5,
              color: const Color(0xFF15803D),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 11, 12, 11),
                child: Row(
                  children: [
                    Icon(
                      Icons.check_circle_rounded,
                      size: 18,
                      color: dark
                          ? const Color(0xFF86EFAC)
                          : const Color(0xFF15803D),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            context.tr('jobs-my-applications'),
                            style: Theme.of(context)
                                .textTheme
                                .labelSmall
                                ?.copyWith(
                                  color: scheme.onSurfaceVariant,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                ),
                          ),
                          const SizedBox(height: 1),
                          Text(
                            application.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .titleSmall
                                ?.copyWith(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: dark
                            ? const Color(0xFF15803D).withValues(alpha: .24)
                            : const Color(0xFFECFDF5),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        _localizedApplicationStatus(
                            context, application.status),
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: dark
                                  ? const Color(0xFF86EFAC)
                                  : const Color(0xFF15803D),
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

Future<void> _showOpportunityFilters(
    BuildContext context, LearnerViewModel viewModel) async {
  final options = <(String, String)>[
    (context.tr('jobs-filter-all'), ''),
    (context.tr('jobs-filter-marketing'), 'marketing'),
    (context.tr('jobs-filter-technology'), 'technology'),
    (context.tr('jobs-filter-business'), 'business'),
  ];
  await showDialog<void>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      scrollable: true,
      title: Text(context.tr('common-filter')),
      contentPadding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: options.map((option) {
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
              Navigator.of(dialogContext).pop();
            },
          );
        }).toList(),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(dialogContext).pop(),
          child: Text(context.tr('common-close')),
        ),
      ],
    ),
  );
}

class _OpportunityCard extends StatelessWidget {
  const _OpportunityCard(
      {required this.opportunity,
      required this.viewModel,
      required this.applied,
      required this.onPracticeReady,
      required this.onStartPractice});
  final Opportunity opportunity;
  final LearnerViewModel viewModel;
  final bool applied;
  final Future<void> Function() onPracticeReady;
  final Future<void> Function() onStartPractice;

  Future<void> _openDetails(BuildContext context, {bool matchNow = false}) =>
      Navigator.of(context).push<void>(
        MaterialPageRoute(
          builder: (_) => _OpportunityDetailPage(
            opportunity: opportunity,
            viewModel: viewModel,
            applied: applied,
            onPracticeReady: onPracticeReady,
            onStartPractice: onStartPractice,
            matchOnOpen: matchNow,
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final organization = opportunity.organizationName.trim();
    final initial = organization.isEmpty ? 'U' : organization[0].toUpperCase();
    final isUef = organization.toUpperCase().contains('UEF');
    final extraSkills = opportunity.requiredSkills.length > 3
        ? opportunity.requiredSkills.length - 3
        : 0;
    final metaParts = <String>[
      if (opportunity.location?.trim().isNotEmpty == true)
        opportunity.location!.trim(),
      if (opportunity.workplace?.trim().isNotEmpty == true)
        opportunity.workplace!.trim(),
    ];

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: AppSurfaceCard(
        padding: const EdgeInsets.all(16),
        radius: 16,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            InkWell(
              borderRadius: BorderRadius.circular(10),
              onTap: () => _openDetails(context),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: dark
                          ? scheme.surfaceContainerHigh
                          : const Color(0xFFF3F5F9),
                      borderRadius: BorderRadius.circular(11),
                      border: Border.all(
                        color: dark
                            ? scheme.outlineVariant.withValues(alpha: .35)
                            : const Color(0xFFE6ECF2),
                      ),
                    ),
                    alignment: Alignment.center,
                    child: isUef
                        ? Image.asset(
                            'assets/brand/logo-horizontal.png',
                            width: 36,
                            height: 32,
                            fit: BoxFit.contain,
                          )
                        : Text(
                            initial,
                            style: TextStyle(
                              fontFamily:
                                  'packages/interview_mobile_ui/SpaceGrotesk',
                              color: scheme.onSurface,
                              fontWeight: FontWeight.w800,
                              fontSize: 17,
                            ),
                          ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          opportunity.title,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style:
                              Theme.of(context).textTheme.titleSmall?.copyWith(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    height: 1.25,
                                  ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          organization,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style:
                              Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: scheme.onSurfaceVariant,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w500,
                                  ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Icon(
                      Icons.chevron_right_rounded,
                      color: scheme.onSurfaceVariant.withValues(alpha: .7),
                      size: 20,
                    ),
                  ),
                ],
              ),
            ),
            if (metaParts.isNotEmpty) ...[
              const SizedBox(height: 10),
              Row(
                children: [
                  Icon(
                    Icons.location_on_outlined,
                    size: 14,
                    color: scheme.onSurfaceVariant,
                  ),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      metaParts.join('  ·  '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                            fontSize: 12.5,
                          ),
                    ),
                  ),
                ],
              ),
            ],
            if (opportunity.requiredSkills.isNotEmpty) ...[
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  ...opportunity.requiredSkills.take(3).map(
                        (skill) => Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: dark
                                ? scheme.surfaceContainerHigh
                                : const Color(0xFFF3F5F9),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            skill,
                            style: Theme.of(context)
                                .textTheme
                                .labelSmall
                                ?.copyWith(
                                  color: scheme.onSurface,
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                ),
                          ),
                        ),
                      ),
                  if (extraSkills > 0)
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 7, vertical: 4),
                      decoration: BoxDecoration(
                        color: dark
                            ? scheme.surfaceContainerHigh
                            : const Color(0xFFF3F5F9),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        '+$extraSkills',
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                              color: scheme.onSurfaceVariant,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                    ),
                ],
              ),
            ],
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Divider(
                height: 1,
                color: dark
                    ? scheme.outlineVariant.withValues(alpha: .35)
                    : const Color(0xFFEEF2F6),
              ),
            ),
            if (applied)
              Row(
                children: [
                  Icon(
                    Icons.verified_rounded,
                    size: 16,
                    color: dark
                        ? const Color(0xFF86EFAC)
                        : const Color(0xFF15803D),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      context.tr('jobs-applied-hint'),
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: dark
                                ? const Color(0xFF86EFAC)
                                : const Color(0xFF15803D),
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                  ),
                ],
              )
            else
              LayoutBuilder(builder: (context, constraints) {
                final stacked = constraints.maxWidth < 330 ||
                    MediaQuery.textScalerOf(context).scale(14) > 16.5;
                final matchBtn = OutlinedButton(
                  onPressed: () => _openDetails(context, matchNow: true),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: scheme.onSurface,
                    side: BorderSide(
                      color: dark
                          ? scheme.outlineVariant
                          : const Color(0xFFDFE5EE),
                    ),
                    minimumSize: const Size.fromHeight(48),
                    padding: const EdgeInsets.symmetric(
                        horizontal: 10, vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(11),
                    ),
                  ),
                  child: Text(
                    context.tr('jobs-add-cv-match'),
                    textAlign: TextAlign.center,
                    maxLines: stacked ? 2 : 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
                final practiceBtn = FilledButton(
                  onPressed: onStartPractice,
                  style: FilledButton.styleFrom(
                    elevation: 0,
                    minimumSize: const Size.fromHeight(48),
                    padding: const EdgeInsets.symmetric(
                        horizontal: 10, vertical: 10),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(11),
                    ),
                  ),
                  child: Text(
                    context.tr('practice-start-session'),
                    textAlign: TextAlign.center,
                    maxLines: stacked ? 2 : 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                );
                return stacked
                    ? Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          matchBtn,
                          const SizedBox(height: 8),
                          practiceBtn,
                        ],
                      )
                    : Row(
                        children: [
                          Expanded(child: matchBtn),
                          const SizedBox(width: 10),
                          Expanded(child: practiceBtn),
                        ],
                      );
              }),
          ],
        ),
      ),
    );
  }
}

class _OpportunityDetailPage extends StatefulWidget {
  const _OpportunityDetailPage(
      {required this.opportunity,
      required this.viewModel,
      required this.applied,
      required this.onPracticeReady,
      required this.onStartPractice,
      this.matchOnOpen = false});
  final Opportunity opportunity;
  final LearnerViewModel viewModel;
  final bool applied;
  final Future<void> Function() onPracticeReady;
  final Future<void> Function() onStartPractice;
  final bool matchOnOpen;

  @override
  State<_OpportunityDetailPage> createState() => _OpportunityDetailPageState();
}

class _OpportunityDetailPageState extends State<_OpportunityDetailPage> {
  bool _matching = false;

  @override
  void initState() {
    super.initState();
    if (widget.matchOnOpen) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _matchCv();
      });
    }
  }

  Future<void> _matchCv() async {
    setState(() => _matching = true);
    final result = await widget.viewModel.uploadAndMatchCv(widget.opportunity);
    if (!mounted) return;
    setState(() => _matching = false);
    if (result == null) return;
    if (result.status != 'SUCCEEDED' || result.score == null) {
      await showUefNoticeDialog(
        context,
        title: context.tr('common-error'),
        message: result.status == 'FAILED'
            ? 'Chưa thể phân tích CV. Hãy thử lại sau.'
            : 'CV vẫn đang được phân tích. Hãy mở lại và thử lại sau ít phút.',
        actionLabel: context.tr('common-close'),
        tone: UefNoticeTone.error,
      );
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
    final viewModel = widget.viewModel;
    final onPracticeReady = widget.onPracticeReady;
    Navigator.of(context).pop();
    await viewModel.startPracticeFromMatch(result, config);
    if (viewModel.practiceSession != null) {
      await onPracticeReady();
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: Text(context.tr('jobs-detail-title')),
      ),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: scheme.primaryContainer,
                            borderRadius: BorderRadius.circular(14),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            widget.opportunity.organizationName.isEmpty
                                ? 'U'
                                : widget.opportunity.organizationName[0]
                                    .toUpperCase(),
                            style: Theme.of(context)
                                .textTheme
                                .titleMedium
                                ?.copyWith(
                                  color: scheme.primary,
                                  fontWeight: FontWeight.w900,
                                ),
                          ),
                        ),
                        const SizedBox(width: 11),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                widget.opportunity.title,
                                style: Theme.of(context)
                                    .textTheme
                                    .titleLarge
                                    ?.copyWith(fontWeight: FontWeight.w800),
                              ),
                              const SizedBox(height: 4),
                              Text(widget.opportunity.organizationName,
                                  style: Theme.of(context)
                                      .textTheme
                                      .bodyMedium
                                      ?.copyWith(color: scheme.primary)),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    Wrap(spacing: 8, runSpacing: 8, children: [
                      if (widget.opportunity.workplace != null)
                        AppStatusChip(
                            label: widget.opportunity.workplace!,
                            icon: Icons.laptop_mac),
                      if (widget.opportunity.location != null)
                        AppStatusChip(
                            label: widget.opportunity.location!,
                            icon: Icons.location_on_outlined),
                    ]),
                    const SizedBox(height: 20),
                    Text(context.tr('jobs-about-role'),
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium
                            ?.copyWith(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 8),
                    Text(widget.opportunity.description,
                        style: Theme.of(context)
                            .textTheme
                            .bodyMedium
                            ?.copyWith(height: 1.5)),
                    const SizedBox(height: 20),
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
                  ],
                ),
              ),
            ),
            Container(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
              decoration: BoxDecoration(
                color: scheme.surface,
                border: Border(top: BorderSide(color: scheme.outlineVariant)),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: SizedBox(
                          height: 50,
                          child: OutlinedButton.icon(
                            onPressed: _matching ? null : _matchCv,
                            icon: _matching
                                ? const SizedBox(
                                    width: 17,
                                    height: 17,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2),
                                  )
                                : const Icon(Icons.analytics_outlined,
                                    size: 19),
                            label: Text(
                              context.tr(_matching
                                  ? 'jobs-matching'
                                  : 'jobs-match-cv-short'),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: SizedBox(
                          height: 50,
                          child: FilledButton.icon(
                            onPressed: () async {
                              Navigator.of(context).pop();
                              await widget.onStartPractice();
                            },
                            icon: const Icon(Icons.psychology_alt_rounded),
                            label: Text(context.tr('jobs-practice-short')),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  if (widget.applied)
                    SizedBox(
                      width: double.infinity,
                      height: 42,
                      child: TextButton.icon(
                        onPressed: null,
                        icon: const Icon(Icons.check_rounded, size: 18),
                        label: Text(context.tr('jobs-application-sent')),
                      ),
                    )
                  else
                    SizedBox(
                      width: double.infinity,
                      height: 42,
                      child: TextButton.icon(
                        onPressed: () async {
                          await widget.viewModel
                              .applyToOpportunity(widget.opportunity.id);
                          if (!context.mounted) return;
                          Navigator.of(context).pop();
                        },
                        icon: const Icon(Icons.send_outlined, size: 17),
                        label: Text(context.tr('jobs-apply-without-interview')),
                      ),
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

class _MatchResultDialog extends StatelessWidget {
  const _MatchResultDialog({required this.result});
  final CvMatchResult result;

  @override
  Widget build(BuildContext context) {
    final eligible = result.eligibleForInterview;
    final scheme = Theme.of(context).colorScheme;
    return AlertDialog(
      scrollable: true,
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

String _localizedApplicationStatus(BuildContext context, String status) {
  final isVietnamese =
      Localizations.localeOf(context).languageCode.toLowerCase() == 'vi';
  switch (status.toUpperCase()) {
    case 'APPLIED':
      return isVietnamese ? 'Đã ứng tuyển' : 'Applied';
    case 'SHORTLISTED':
      return isVietnamese ? 'Ưu tiên' : 'Shortlisted';
    case 'INTERVIEW_INVITED':
      return isVietnamese ? 'Mời phỏng vấn' : 'Invited';
    case 'REJECTED':
      return isVietnamese ? 'Không phù hợp' : 'Rejected';
    default:
      return status;
  }
}
