import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class PracticeSetupSheet extends StatefulWidget {
  const PracticeSetupSheet({
    required this.document,
    this.interviewDocument,
    this.presentationDocument,
    this.initialMode = PracticeMode.interview,
    this.initialLanguage = 'vi',
    this.initialQuestionCount = 5,
    this.initialDurationSeconds = 900,
    super.key,
  });

  final DocumentStatus document;
  final DocumentStatus? interviewDocument;
  final DocumentStatus? presentationDocument;
  final PracticeMode initialMode;
  final String initialLanguage;
  final int initialQuestionCount;
  final int initialDurationSeconds;

  @override
  State<PracticeSetupSheet> createState() => _PracticeSetupSheetState();
}

class _PracticeSetupSheetState extends State<PracticeSetupSheet> {
  late PracticeMode _mode;
  late int _questionCount;
  late int _durationSeconds;
  late String _language;

  DocumentStatus? _documentFor(PracticeMode mode) {
    final candidate = mode == PracticeMode.presentation
        ? widget.presentationDocument
        : widget.interviewDocument;
    if (candidate != null) return candidate;
    final kind = mode == PracticeMode.presentation ? 'PRESENTATION' : 'CV';
    return widget.document.kind == kind ? widget.document : null;
  }

  @override
  void initState() {
    super.initState();
    _mode = widget.initialMode;
    _language = widget.initialLanguage == 'en' ? 'en' : 'vi';
    _questionCount = widget.initialQuestionCount;
    _durationSeconds = widget.initialDurationSeconds;
  }

  void _saveSettings(VoidCallback update) {
    setState(() {
      update();
    });
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final document = _documentFor(_mode);
    final canCreate = document?.status == 'READY';
    final minutes = (_durationSeconds / 60).round();
    final interviewEnabled = widget.interviewDocument?.status == 'READY' ||
        widget.document.kind == 'CV';
    final presentationEnabled =
        widget.presentationDocument?.status == 'READY' ||
            widget.document.kind == 'PRESENTATION';

    return Scaffold(
      backgroundColor: scheme.surfaceContainerLow,
      appBar: AppBar(
        backgroundColor: scheme.surfaceContainerLow,
        surfaceTintColor: Colors.transparent,
        leading: IconButton(
          tooltip: context.tr('common-close'),
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(Icons.arrow_back_rounded),
        ),
        title: Text(context.tr('practice-setup-title')),
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(
          color: scheme.surface,
          border: Border(top: BorderSide(color: scheme.outlineVariant)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: .04),
              blurRadius: 12,
              offset: const Offset(0, -4),
            ),
          ],
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 54),
              child: FilledButton.icon(
                onPressed: canCreate
                    ? () => Navigator.of(context).pop(PracticeConfig(
                          mode: _mode,
                          questionCount: _questionCount,
                          durationSeconds: _durationSeconds,
                          language: _language,
                          documentKind: _mode == PracticeMode.presentation
                              ? 'PRESENTATION'
                              : 'CV',
                        ))
                    : null,
                icon: const Icon(Icons.arrow_forward_rounded, size: 19),
                label: Text(
                    textAlign: TextAlign.center,
                    context.tr('practice-setup-continue', {
                      'count': _questionCount,
                      'minutes': minutes,
                    })),
              ),
            ),
          ),
        ),
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          children: [
            AppFlowSteps(
              labels: [
                context.tr('practice-flow-step-document'),
                context.tr('practice-flow-step-settings'),
                context.tr('practice-flow-step-practice'),
              ],
              currentStep: 1,
            ),
            const SizedBox(height: 18),
            Text(
              context.tr('practice-setup-heading'),
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w800,
                    height: 1.16,
                    letterSpacing: -.4,
                  ),
            ),
            const SizedBox(height: 20),
            _SettingLabel(title: context.tr('practice-choose-format')),
            const SizedBox(height: 9),
            LayoutBuilder(builder: (context, constraints) {
              final cards = [
                _PracticeModeCard(
                  icon: Icons.work_outline_rounded,
                  title: context.tr(PracticeMode.interview.titleKey()),
                  subtitle: context.tr('practice-interview-description'),
                  selected: _mode == PracticeMode.interview,
                  enabled: interviewEnabled,
                  onTap: () =>
                      _saveSettings(() => _mode = PracticeMode.interview),
                ),
                _PracticeModeCard(
                  icon: Icons.present_to_all_outlined,
                  title: context.tr(PracticeMode.presentation.titleKey()),
                  subtitle: context.tr('practice-presentation-description'),
                  selected: _mode == PracticeMode.presentation,
                  enabled: presentationEnabled,
                  onTap: () =>
                      _saveSettings(() => _mode = PracticeMode.presentation),
                )
              ];
              return constraints.maxWidth < 340 ||
                      MediaQuery.textScalerOf(context).scale(14) > 17
                  ? Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                          cards[0],
                          const SizedBox(height: 10),
                          cards[1]
                        ])
                  : IntrinsicHeight(
                      child: Row(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                          Expanded(child: cards[0]),
                          const SizedBox(width: 10),
                          Expanded(child: cards[1])
                        ]));
            }),
            const SizedBox(height: 16),
            _SelectedDocument(document: document, mode: _mode),
            const SizedBox(height: 19),
            _SettingLabel(title: context.tr('practice-language')),
            const SizedBox(height: 8),
            Wrap(spacing: 10, runSpacing: 8, children: [
              for (final choice in [('vi', 'Tiếng Việt'), ('en', 'English')])
                ChoiceChip(
                    label: Text(choice.$2),
                    selected: _language == choice.$1,
                    onSelected: (selected) {
                      if (selected) {
                        _saveSettings(() => _language = choice.$1);
                      }
                    }),
            ]),
            const SizedBox(height: 20),
            _SettingLabel(title: context.tr('practice-question-count')),
            const SizedBox(height: 9),
            LayoutBuilder(
              builder: (context, constraints) {
                const gap = 8.0;
                final columns =
                    MediaQuery.textScalerOf(context).scale(14) > 17 ||
                            constraints.maxWidth < 300
                        ? 2
                        : 4;
                final width =
                    (constraints.maxWidth - gap * (columns - 1)) / columns;
                return Wrap(
                  spacing: gap,
                  runSpacing: gap,
                  children: [3, 5, 8, 10].map((count) {
                    return _QuestionCountOption(
                      width: width,
                      count: count,
                      selected: _questionCount == count,
                      onTap: () => _saveSettings(() => _questionCount = count),
                    );
                  }).toList(),
                );
              },
            ),
            const SizedBox(height: 20),
            _SettingLabel(title: context.tr('practice-duration')),
            const SizedBox(height: 9),
            LayoutBuilder(
              builder: (context, constraints) {
                const gap = 8.0;
                final columns =
                    MediaQuery.textScalerOf(context).scale(14) > 17 ? 2 : 3;
                final width =
                    (constraints.maxWidth - gap * (columns - 1)) / columns;
                return Wrap(
                  spacing: gap,
                  runSpacing: gap,
                  children: [3, 5, 8, 10, 15, 20].map((value) {
                    return SizedBox(
                      width: width,
                      child: _DurationOption(
                        label: context.tr('practice-duration-minutes', {
                          'minutes': value,
                        }),
                        selected: _durationSeconds == value * 60,
                        onTap: () =>
                            _saveSettings(() => _durationSeconds = value * 60),
                      ),
                    );
                  }).toList(),
                );
              },
            ),
            if (!canCreate) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: scheme.tertiaryContainer.withValues(alpha: .55),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(children: [
                  Icon(Icons.info_outline_rounded,
                      size: 18, color: scheme.onTertiaryContainer),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Text(
                      document == null || document.status == 'FAILED'
                          ? context.tr('practice-flow-upload-hint')
                          : context.tr('practice-flow-document-processing'),
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onTertiaryContainer,
                          ),
                    ),
                  ),
                ]),
              ),
            ],
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: scheme.primaryContainer.withValues(alpha: .42),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.lock_outline_rounded,
                      size: 18, color: scheme.primary),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Text(
                      context.tr('practice-setup-privacy'),
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurface,
                            height: 1.35,
                          ),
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

class _SelectedDocument extends StatelessWidget {
  const _SelectedDocument({required this.document, required this.mode});

  final DocumentStatus? document;
  final PracticeMode mode;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final ready = document?.status == 'READY';
    final label = context.tr(mode == PracticeMode.presentation
        ? 'practice-source-presentation'
        : 'practice-source-cv');
    return Card.outlined(
      margin: EdgeInsets.zero,
      color: scheme.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: ready
              ? scheme.primary.withValues(alpha: .25)
              : scheme.outlineVariant,
        ),
      ),
      child: ListTile(
        dense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 3),
        leading: Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: scheme.primaryContainer.withValues(alpha: .6),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(Icons.picture_as_pdf_outlined, color: scheme.primary),
        ),
        title: Text(
          document?.filename ?? label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context)
              .textTheme
              .bodyMedium
              ?.copyWith(fontWeight: FontWeight.w700),
        ),
        subtitle: Text(ready
            ? context.tr('practice-flow-document-ready')
            : context.tr('practice-flow-document-processing')),
        trailing: Icon(
          ready ? Icons.check_circle_rounded : Icons.info_outline_rounded,
          color: ready ? const Color(0xFF047857) : scheme.onSurfaceVariant,
        ),
      ),
    );
  }
}

class _PracticeModeCard extends StatelessWidget {
  const _PracticeModeCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final foreground = enabled ? scheme.onSurface : scheme.onSurfaceVariant;
    return Semantics(
      button: true,
      selected: selected,
      enabled: enabled,
      label: '$title. $subtitle',
      child: AnimatedOpacity(
        opacity: enabled ? 1 : .5,
        duration: AppMotion.duration(context, 150),
        child: Material(
          color: selected
              ? scheme.primaryContainer.withValues(alpha: .62)
              : scheme.surface,
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            onTap: enabled ? onTap : null,
            borderRadius: BorderRadius.circular(16),
            child: AnimatedContainer(
              duration: AppMotion.duration(context, 180),
              constraints: const BoxConstraints(minHeight: 132),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: selected ? scheme.primary : scheme.outlineVariant,
                  width: selected ? 1.5 : 1,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: BoxDecoration(
                        color: selected
                            ? scheme.primary
                            : scheme.surfaceContainerHigh,
                        borderRadius: BorderRadius.circular(11),
                      ),
                      child: Icon(icon,
                          size: 18,
                          color: selected ? scheme.onPrimary : foreground),
                    ),
                    const Spacer(),
                    if (selected)
                      Icon(Icons.check_circle_rounded,
                          size: 18, color: scheme.primary),
                  ]),
                  const SizedBox(height: 8),
                  Text(title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                            color: foreground,
                            fontWeight: FontWeight.w800,
                          )),
                  const SizedBox(height: 2),
                  Text(subtitle,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: scheme.onSurfaceVariant, height: 1.4)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _QuestionCountOption extends StatelessWidget {
  const _QuestionCountOption({
    required this.width,
    required this.count,
    required this.selected,
    required this.onTap,
  });

  final double width;
  final int count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return _SelectionTile(
      width: width,
      height: 62 +
          (MediaQuery.textScalerOf(context).scale(28) - 28)
              .clamp(0, double.infinity),
      selected: selected,
      onTap: onTap,
      child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
        Text('$count',
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w800,
                  color: selected ? scheme.primary : scheme.onSurface,
                )),
        Text(context.tr('practice-questions-short'),
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: scheme.onSurfaceVariant,
                  fontSize: 12,
                )),
      ]),
    );
  }
}

class _DurationOption extends StatelessWidget {
  const _DurationOption({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => _SelectionTile(
        height: 48 +
            (MediaQuery.textScalerOf(context).scale(16) - 16)
                .clamp(0, double.infinity),
        selected: selected,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 2),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(label,
                maxLines: 1,
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    )),
          ),
        ),
      );
}

class _SelectionTile extends StatelessWidget {
  const _SelectionTile({
    required this.height,
    required this.selected,
    required this.onTap,
    required this.child,
    this.width,
  });

  final double? width;
  final double height;
  final bool selected;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SizedBox(
      width: width,
      height: height,
      child: Material(
        color: selected
            ? scheme.primaryContainer.withValues(alpha: .7)
            : scheme.surface,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: AnimatedContainer(
            duration: AppMotion.duration(context, 180),
            curve: Curves.easeOutCubic,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: selected ? scheme.primary : scheme.outlineVariant,
                width: selected ? 1.5 : 1,
              ),
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

class _SettingLabel extends StatelessWidget {
  const _SettingLabel({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) => Text(
        title,
        style: Theme.of(context)
            .textTheme
            .labelLarge
            ?.copyWith(fontWeight: FontWeight.w800),
      );
}
