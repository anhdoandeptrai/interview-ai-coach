import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';

class PracticeSessionCard extends StatelessWidget {
  const PracticeSessionCard({
    required this.session,
    this.coaching,
    required this.answerController,
    required this.saving,
    required this.evaluating,
    required this.answerRevision,
    required this.onResponseChanged,
    required this.onSave,
    required this.onComplete,
    required this.onCaptureVideo,
    required this.capturing,
    super.key,
  });

  final PracticeSession session;
  final CoachingInsight? coaching;
  final TextEditingController answerController;
  final bool saving;
  final bool evaluating;
  final int answerRevision;
  final VoidCallback onResponseChanged;
  final Future<void> Function(Question question) onSave;
  final Future<void> Function() onComplete;
  final Future<void> Function() onCaptureVideo;
  final bool capturing;

  @override
  Widget build(BuildContext context) {
    final questions = session.questionSet.questions;
    if (questions.isEmpty) {
      return Card.filled(
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
        child: Padding(
          padding: EdgeInsets.all(20),
          child:
              Text(context.tr('practice-no-questions')),
        ),
      );
    }
    final index = session.currentQuestionOrder >= questions.length
        ? questions.length - 1
        : session.currentQuestionOrder;
    final question = questions[index];
    final completed = session.status == 'COMPLETED';
    final progress = (index + 1) / questions.length;
    return Card.filled(
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(context.tr('practice-session'),
                      style: Theme.of(context)
                          .textTheme
                          .titleLarge
                          ?.copyWith(fontWeight: FontWeight.w800)),
                ),
                Chip(label: Text('${index + 1}/${questions.length}')),
              ],
            ),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(value: progress, minHeight: 8),
            ),
            const SizedBox(height: 20),
            Text(question.category.toUpperCase(),
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      color: Theme.of(context).colorScheme.primary,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.8,
                    )),
            const SizedBox(height: 8),
            Text(question.prompt,
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w700, height: 1.35)),
            const SizedBox(height: 16),
            TextField(
              controller: answerController,
              enabled: !completed && !saving && !evaluating,
              minLines: 5,
              maxLines: 8,
              keyboardType: TextInputType.multiline,
              textInputAction: TextInputAction.newline,
              onChanged: (_) => onResponseChanged(),
              decoration: InputDecoration(
                labelText: context.tr('practice-your-answer'),
                alignLabelWithHint: true,
                hintText: context.tr('practice-answer-hint'),
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: completed || saving || evaluating
                        ? null
                        : () => onSave(question),
                    child: Text(saving ? context.tr('common-saving') : context.tr('practice-save-answer')),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(
                    onPressed: completed || evaluating ? null : onComplete,
                    child: Text(evaluating
                        ? context.tr('practice-evaluating')
                        : completed
                            ? context.tr('common-completed')
                            : context.tr('practice-finish-session')),
                  ),
                ),
              ],
            ),
            if (!completed) ...[
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed:
                    saving || evaluating || capturing ? null : onCaptureVideo,
                icon: capturing
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.videocam_outlined),
                label: Text(capturing
                    ? context.tr('camera-uploading')
                    : context.tr('practice-camera-voice')),
              ),
            ],
            const SizedBox(height: 8),
            Text(context.tr('practice-revision-hint', {'revision': answerRevision}),
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant)),
            if (evaluating)
              const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: LinearProgressIndicator()),
            if (session.evaluation?.status == 'SUCCEEDED')
              _EvaluationSummary(evaluation: session.evaluation!),
            if (session.evaluation?.status == 'FAILED')
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(context.tr('errors-evaluation-failed'),
                    style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
                        fontWeight: FontWeight.w600)),
              ),
            if (coaching != null) _CoachingReadiness(coaching: coaching!),
          ],
        ),
      ),
    );
  }
}

class _CoachingReadiness extends StatelessWidget {
  const _CoachingReadiness({required this.coaching});
  final CoachingInsight coaching;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            Chip(label: Text(context.tr('practice-content-status', {'status': coaching.contentStatus.toLowerCase()}))),
            Chip(label: Text(context.tr('practice-voice-status', {'status': coaching.voiceStatus.toLowerCase()}))),
            Chip(
                label:
                    Text(context.tr('practice-camera-status', {'status': coaching.nonVerbalStatus.toLowerCase()}))),
            if (coaching.voiceInsight != null)
              _MediaInsightChip(
                  label: context.tr('practice-voice-confidence'), insight: coaching.voiceInsight!),
            if (coaching.nonVerbalInsight != null)
              _MediaInsightChip(
                  label: context.tr('practice-camera-confidence'),
                  insight: coaching.nonVerbalInsight!),
          ],
        ),
      );
}

class _MediaInsightChip extends StatelessWidget {
  const _MediaInsightChip({required this.label, required this.insight});
  final String label;
  final MediaInsight insight;

  @override
  Widget build(BuildContext context) => Tooltip(
        message: insight.status == 'READY'
            ? '${insight.reason} · ${insight.featureSetVersion}'
            : insight.reason,
        child: Chip(
          avatar: const Icon(Icons.insights_outlined, size: 18),
          label: Text('$label ${(insight.confidence * 100).round()}%'),
        ),
      );
}

class _EvaluationSummary extends StatelessWidget {
  const _EvaluationSummary({required this.evaluation});
  final PracticeEvaluation evaluation;

  @override
  Widget build(BuildContext context) => Card.outlined(
        margin: const EdgeInsets.only(top: 16),
        color: Theme.of(context).colorScheme.primaryContainer,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.auto_awesome,
                      color: Theme.of(context).colorScheme.primary),
                  const SizedBox(width: 8),
                  Text(context.tr('practice-ai-feedback'),
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w800)),
                ],
              ),
              const SizedBox(height: 8),
              Text(context.tr('practice-score', {'score': evaluation.score ?? 0}),
                  style: Theme.of(context)
                      .textTheme
                      .headlineSmall
                      ?.copyWith(fontWeight: FontWeight.w900)),
              if (evaluation.breakdown.isNotEmpty) ...[
                const SizedBox(height: 12),
                Text(
                    context.tr('practice-score-breakdown', {'version': evaluation.scoreVersion ?? 'rubric-v1'}),
                    style: Theme.of(context)
                        .textTheme
                        .labelLarge
                        ?.copyWith(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                ...evaluation.breakdown.map((dimension) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(children: [
                            Expanded(child: Text(dimension.label)),
                            Text('${dimension.score}')
                          ]),
                          const SizedBox(height: 4),
                          LinearProgressIndicator(
                              value: dimension.score / 100, minHeight: 6),
                        ],
                      ),
                    )),
              ],
              if (evaluation.summary != null)
                Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(evaluation.summary!)),
              if (evaluation.strengths.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Text(context.tr('practice-strengths', {'items': evaluation.strengths.join(' ')})),
                ),
              if (evaluation.improvements.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child:
                      Text(context.tr('practice-next-focus', {'items': evaluation.improvements.join(' ')})),
                ),
            ],
          ),
        ),
      );
}
