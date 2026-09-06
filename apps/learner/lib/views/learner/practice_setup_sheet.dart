import 'package:flutter/material.dart';

import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class PracticeSetupSheet extends StatefulWidget {
  const PracticeSetupSheet(
      {this.initialMode = PracticeMode.interview, super.key});

  final PracticeMode initialMode;

  @override
  State<PracticeSetupSheet> createState() => _PracticeSetupSheetState();
}

class _PracticeSetupSheetState extends State<PracticeSetupSheet> {
  late PracticeMode _mode;
  int _questionCount = 5;
  int _durationSeconds = 900;
  String _language = 'vi';

  @override
  void initState() {
    super.initState();
    _mode = widget.initialMode;
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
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
            Text(context.tr('practice-build-room'),
                style: Theme.of(context)
                    .textTheme
                    .headlineSmall
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Text(context.tr('practice-choose-format'),
                style: Theme.of(context)
                    .textTheme
                    .bodyMedium
                    ?.copyWith(color: scheme.onSurfaceVariant)),
            const SizedBox(height: 20),
            Text(context.tr('practice-format'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            ...PracticeMode.values.map((mode) => _ModeTile(
                  mode: mode,
                  selected: _mode == mode,
                  onTap: () => setState(() => _mode = mode),
                )),
            const SizedBox(height: 18),
            Text(context.tr('practice-question-count'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Wrap(
                spacing: 8,
                children: [3, 5, 8, 10]
                    .map((count) => ChoiceChip(
                          label: Text('$count'),
                          selected: _questionCount == count,
                          onSelected: (_) =>
                              setState(() => _questionCount = count),
                        ))
                    .toList()),
            const SizedBox(height: 18),
            Text(context.tr('practice-language'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              value: _language,
              decoration: InputDecoration(
                  labelText: context.tr('practice-language-label'),
                  prefixIcon: const Icon(Icons.translate_rounded)),
              items: [
                DropdownMenuItem(
                    value: 'vi',
                    child: Text(context.tr('practice-language-vi'))),
                DropdownMenuItem(
                    value: 'en',
                    child: Text(context.tr('practice-language-en'))),
              ],
              onChanged: (value) => setState(() => _language = value ?? 'vi'),
            ),
            const SizedBox(height: 18),
            Text(context.tr('practice-duration'),
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Wrap(
                spacing: 8,
                children: [5, 10, 15, 20]
                    .map((minutes) => ChoiceChip(
                          label: Text(context.tr('practice-duration-minutes',
                              {'minutes': minutes})),
                          selected: _durationSeconds == minutes * 60,
                          onSelected: (_) =>
                              setState(() => _durationSeconds = minutes * 60),
                        ))
                    .toList()),
            const SizedBox(height: 24),
            SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: () => Navigator.of(context).pop(PracticeConfig(
                    mode: _mode,
                    questionCount: _questionCount,
                    durationSeconds: _durationSeconds,
                    language: _language,
                  )),
                  icon: const Icon(Icons.arrow_forward_rounded),
                  label: Text(context.tr('practice-upload-create-room')),
                )),
          ]),
        ),
      ),
    );
  }
}

class _ModeTile extends StatelessWidget {
  const _ModeTile(
      {required this.mode, required this.selected, required this.onTap});
  final PracticeMode mode;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: selected
                ? scheme.primaryContainer
                : scheme.surfaceContainerHighest,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
                color: selected ? scheme.primary : scheme.outlineVariant,
                width: selected ? 2 : 1),
          ),
          child: Row(children: [
            Icon(mode.icon,
                color: selected ? scheme.primary : scheme.onSurfaceVariant),
            const SizedBox(width: 14),
            Expanded(
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                  Text(context.tr(mode.titleKey()),
                      style: Theme.of(context)
                          .textTheme
                          .titleSmall
                          ?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text(context.tr(mode.descriptionKey()),
                      style: Theme.of(context)
                          .textTheme
                          .bodySmall
                          ?.copyWith(color: scheme.onSurfaceVariant)),
                ])),
            if (selected)
              Icon(Icons.check_circle_rounded, color: scheme.primary),
          ]),
        ),
      ),
    );
  }
}
