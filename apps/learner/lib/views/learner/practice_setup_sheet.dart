import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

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
        padding: const EdgeInsets.fromLTRB(20, 10, 20, 20),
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
            AppTopBar(
              title: context.tr('practice-build-room'),
              subtitle: context.tr('practice-choose-format'),
            ),
            const SizedBox(height: 20),
            Row(children: [
              AppChoicePill(
                label: context.tr('practice-interview-mode'),
                selected: _mode == PracticeMode.interview,
                onTap: () => setState(() => _mode = PracticeMode.interview),
              ),
              const SizedBox(width: 10),
              AppChoicePill(
                label: context.tr('practice-presentation-mode'),
                selected: _mode == PracticeMode.presentation,
                onTap: () => setState(() => _mode = PracticeMode.presentation),
              ),
            ]),
            const SizedBox(height: 10),
            Card.filled(
              color: _mode == PracticeMode.interview
                  ? scheme.primaryContainer
                  : scheme.tertiaryContainer,
              child: ListTile(
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
                leading: Icon(_mode.icon,
                    color: _mode == PracticeMode.interview
                        ? scheme.onPrimaryContainer
                        : scheme.onTertiaryContainer),
                title: Text(context.tr(_mode.titleKey()),
                    style: const TextStyle(fontWeight: FontWeight.w800)),
                subtitle: Text(context.tr(_mode.descriptionKey())),
              ),
            ),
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
