import 'package:flutter/material.dart';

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

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final document = _documentFor(_mode);
    final canCreate = document?.status == 'READY';
    final minutes = (_durationSeconds / 60).round();
    return Scaffold(
      backgroundColor: scheme.surface,
      appBar: AppBar(
        leading: IconButton(
          tooltip: context.tr('common-close'),
          onPressed: () => Navigator.of(context).pop(),
          icon: const Icon(Icons.arrow_back_rounded),
        ),
        title: const Text('Thiết lập buổi luyện'),
      ),
      bottomNavigationBar: ColoredBox(
        color: scheme.surface,
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: SizedBox(
              height: 50,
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
                icon: const Icon(Icons.auto_awesome_rounded, size: 18),
                label: Text(
                  'Tạo buổi luyện · $_questionCount câu · $minutes phút',
                ),
              ),
            ),
          ),
        ),
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          children: [
            SegmentedButton<PracticeMode>(
              showSelectedIcon: false,
              segments: [
                ButtonSegment(
                  value: PracticeMode.interview,
                  icon: const Icon(Icons.work_outline_rounded, size: 18),
                  label: Text(context.tr(PracticeMode.interview.titleKey())),
                ),
                ButtonSegment(
                  value: PracticeMode.presentation,
                  icon: const Icon(Icons.present_to_all_outlined, size: 18),
                  label: Text(context.tr(PracticeMode.presentation.titleKey())),
                ),
              ],
              selected: {_mode},
              onSelectionChanged: (selection) {
                if (selection.isNotEmpty) {
                  setState(() => _mode = selection.first);
                }
              },
            ),
            const SizedBox(height: 10),
            _SelectedDocument(document: document, mode: _mode),
            const SizedBox(height: 12),
            _SettingLabel(title: 'Ngôn ngữ'),
            const SizedBox(height: 6),
            SegmentedButton<String>(
              showSelectedIcon: false,
              segments: const [
                ButtonSegment(value: 'vi', label: Text('Tiếng Việt')),
                ButtonSegment(value: 'en', label: Text('English')),
              ],
              selected: {_language},
              onSelectionChanged: (selection) {
                if (selection.isNotEmpty) {
                  setState(() => _language = selection.first);
                }
              },
            ),
            const SizedBox(height: 12),
            _SettingLabel(title: 'Số câu hỏi'),
            const SizedBox(height: 6),
            Wrap(
              spacing: 7,
              runSpacing: 4,
              children: [3, 5, 8, 10].map((count) {
                return ChoiceChip(
                  label: Text('$count câu'),
                  selected: _questionCount == count,
                  showCheckmark: false,
                  onSelected: (_) => setState(() => _questionCount = count),
                );
              }).toList(),
            ),
            const SizedBox(height: 10),
            _SettingLabel(title: 'Thời lượng'),
            const SizedBox(height: 6),
            Wrap(
              spacing: 7,
              runSpacing: 4,
              children: [5, 8, 10, 15, 20].map((value) {
                return ChoiceChip(
                  label: Text(context.tr('practice-duration-minutes', {
                    'minutes': value,
                  })),
                  selected: _durationSeconds == value * 60,
                  showCheckmark: false,
                  onSelected: (_) =>
                      setState(() => _durationSeconds = value * 60),
                );
              }).toList(),
            ),
            if (!canCreate) ...[
              const SizedBox(height: 8),
              Text(
                document == null || document.status == 'FAILED'
                    ? 'Hãy tải đúng tài liệu PDF ở tab Luyện tập để tiếp tục.'
                    : 'Tài liệu đang được xử lý.',
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: scheme.onSurfaceVariant),
              ),
            ],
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
    final label = mode == PracticeMode.presentation ? 'PDF slide' : 'CV';
    return Card.outlined(
      child: ListTile(
        dense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 12),
        leading: Icon(Icons.picture_as_pdf_outlined, color: scheme.primary),
        title: Text(document?.filename ?? 'Chưa có $label'),
        subtitle: Text(ready ? '$label · Sẵn sàng' : '$label · Chưa sẵn sàng'),
        trailing: Icon(
          ready ? Icons.check_circle_rounded : Icons.info_outline_rounded,
          color: ready ? const Color(0xFF047857) : scheme.onSurfaceVariant,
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
