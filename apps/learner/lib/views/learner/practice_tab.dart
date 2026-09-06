import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';

class PracticeTab extends StatelessWidget {
  const PracticeTab({
    required this.viewModel,
    required this.profile,
    required this.settings,
    required this.onStartPractice,
    required this.onOpenCamera,
    super.key,
  });

  final LearnerViewModel viewModel;
  final UserProfile profile;
  final UserSettings settings;
  final Future<void> Function() onStartPractice;
  final Future<void> Function() onOpenCamera;

  @override
  Widget build(BuildContext context) {
    final firstName = profile.displayName.split(' ').first;
    final document = viewModel.document;
    final practice = viewModel.practiceSession;
    return SafeArea(
      child: RefreshIndicator(
        onRefresh: viewModel.loadHistory,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: AppUi.pagePadding,
          children: [
            Text(context.tr('home-greeting', {'name': firstName}),
                style: Theme.of(context)
                    .textTheme
                    .headlineMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Text(context.tr('practice-confidence-hint'),
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant)),
            const SizedBox(height: 20),
            _WelcomeCard(firstName: firstName),
            const SizedBox(height: 16),
            _UploadCard(viewModel: viewModel, onStartPractice: onStartPractice),
            if (viewModel.uploading)
              const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: LinearProgressIndicator()),
            if (viewModel.error != null)
              Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: _ErrorCard(message: viewModel.error!)),
            if (document != null)
              Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: _DocumentStatusCard(document: document)),
            if (viewModel.generating)
              const Padding(
                  padding: EdgeInsets.only(top: 16), child: _GeneratingCard()),
            if (practice != null && practice.questionSet.questions.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: _ReadySessionCard(
                  session: practice,
                  onOpenCamera: onOpenCamera,
                  onReviewText: () => _openTextPractice(context),
                ),
              ),
            if (practice != null &&
                (practice.status == 'COMPLETED' || practice.evaluation != null))
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: _EvaluationStatusCard(
                  session: practice,
                  coaching: viewModel.coachingInsight,
                ),
              ),
            const SizedBox(height: 16),
            _QuickStats(
                sessions: viewModel.history.length,
                targetMinutes: settings.defaultDurationSeconds ~/ 60),
          ],
        ),
      ),
    );
  }
}

class _EvaluationStatusCard extends StatelessWidget {
  const _EvaluationStatusCard({required this.session, required this.coaching});

  final PracticeSession session;
  final CoachingInsight? coaching;

  @override
  Widget build(BuildContext context) {
    final evaluation = session.evaluation;
    final status = evaluation?.status;
    final ready = status == 'SUCCEEDED';
    final failed = status == 'FAILED';
    final scheme = Theme.of(context).colorScheme;
    final evaluationRuns = session.aiRuns
        .where((run) => run.jobName == 'session.evaluate')
        .toList();
    final latestRun = evaluationRuns.isNotEmpty
        ? evaluationRuns.first
        : (session.aiRuns.isNotEmpty ? session.aiRuns.first : null);
    final color = ready
        ? scheme.primary
        : failed
            ? scheme.error
            : scheme.tertiary;
    final title = ready
        ? context.tr('practice-result-ready')
        : failed
            ? context.tr('practice-result-failed')
            : context.tr('practice-result-processing');
    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(
                ready
                    ? Icons.verified_outlined
                    : failed
                        ? Icons.error_outline
                        : Icons.sync,
                color: color),
            const SizedBox(width: 10),
            Expanded(
                child: Text(title,
                    style: Theme.of(context)
                        .textTheme
                        .titleMedium
                        ?.copyWith(fontWeight: FontWeight.w800))),
            if (ready && evaluation?.score != null)
              Text('${evaluation!.score}/100',
                  style: Theme.of(context)
                      .textTheme
                      .headlineSmall
                      ?.copyWith(color: color, fontWeight: FontWeight.w900)),
          ]),
          const SizedBox(height: 8),
          Text(
              ready
                  ? context.tr('practice-result-be')
                  : context.tr('practice-result-sending'),
              style: Theme.of(context)
                  .textTheme
                  .bodyMedium
                  ?.copyWith(color: scheme.onSurfaceVariant)),
          if (latestRun != null) ...[
            const SizedBox(height: 10),
            Wrap(spacing: 8, runSpacing: 8, children: [
              Chip(
                  avatar: const Icon(Icons.sync_alt_rounded, size: 16),
                  label: Text(context.tr('practice-result-run-status',
                      {'status': latestRun.status}))),
              if (latestRun.provider != null)
                Chip(
                    label: Text(context.tr('practice-result-provider',
                        {'provider': latestRun.provider!}))),
              if (latestRun.model != null)
                Chip(
                    label: Text(context.tr(
                        'practice-result-model', {'model': latestRun.model!}))),
            ]),
          ],
          if (ready && evaluation?.summary != null) ...[
            const SizedBox(height: 12),
            Text(evaluation!.summary!,
                style: Theme.of(context).textTheme.bodyMedium),
          ],
          if (ready && evaluation?.scoreVersion != null) ...[
            const SizedBox(height: 10),
            Text(
                '${context.tr('practice-result-score-version')}: ${evaluation!.scoreVersion}',
                style: Theme.of(context)
                    .textTheme
                    .labelSmall
                    ?.copyWith(color: scheme.onSurfaceVariant)),
          ],
          if (ready && coaching != null) ...[
            const SizedBox(height: 12),
            Wrap(spacing: 8, runSpacing: 8, children: [
              Chip(
                  label: Text(
                      '${context.tr('practice-result-voice')}: ${coaching!.voiceStatus}')),
              Chip(
                  label: Text(
                      '${context.tr('practice-result-vision')}: ${coaching!.nonVerbalStatus}')),
            ]),
          ],
        ]),
      ),
    );
  }
}

class _WelcomeCard extends StatelessWidget {
  const _WelcomeCard({required this.firstName});
  final String firstName;

  @override
  Widget build(BuildContext context) => Card.filled(
        color: Theme.of(context).colorScheme.primaryContainer,
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.insights_outlined,
                  size: 28,
                  color: Theme.of(context).colorScheme.onPrimaryContainer),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(context.tr('practice-next-win'),
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium
                            ?.copyWith(
                                color: Theme.of(context)
                                    .colorScheme
                                    .onPrimaryContainer,
                                fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    Text(
                        context.tr('practice-upload-hint', {'name': firstName}),
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: Theme.of(context)
                                .colorScheme
                                .onPrimaryContainer)),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
}

class _UploadCard extends StatelessWidget {
  const _UploadCard({required this.viewModel, required this.onStartPractice});
  final LearnerViewModel viewModel;
  final Future<void> Function() onStartPractice;

  @override
  Widget build(BuildContext context) => Card.outlined(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.secondaryContainer,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Icon(Icons.picture_as_pdf_outlined,
                        color:
                            Theme.of(context).colorScheme.onSecondaryContainer),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(context.tr('practice-start-session'),
                            style: Theme.of(context)
                                .textTheme
                                .titleMedium
                                ?.copyWith(fontWeight: FontWeight.w800)),
                        const SizedBox(height: 4),
                        Text(context.tr('practice-pdf-limit'),
                            style: Theme.of(context)
                                .textTheme
                                .bodyMedium
                                ?.copyWith(
                                    color: Theme.of(context)
                                        .colorScheme
                                        .onSurfaceVariant)),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                    onPressed: viewModel.uploading ? null : onStartPractice,
                    icon: const Icon(Icons.upload_file_outlined),
                    label: Text(context.tr('practice-choose-pdf'))),
              ),
            ],
          ),
        ),
      );
}

class _ReadySessionCard extends StatelessWidget {
  const _ReadySessionCard({
    required this.session,
    required this.onOpenCamera,
    required this.onReviewText,
  });

  final PracticeSession session;
  final Future<void> Function() onOpenCamera;
  final VoidCallback onReviewText;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final presentation = session.questionSet.mode == 'PRESENTATION';
    return Card.filled(
      color: scheme.primaryContainer,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(
                presentation
                    ? Icons.slideshow_outlined
                    : Icons.videocam_outlined,
                color: scheme.onPrimaryContainer),
            const SizedBox(width: 10),
            Expanded(
                child: Text(
              context.tr(presentation
                  ? 'practice-presentation-ready'
                  : 'practice-interview-ready'),
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: scheme.onPrimaryContainer,
                  fontWeight: FontWeight.w800),
            )),
            Chip(
                label: Text(context.tr('practice-prompts',
                    {'count': session.questionSet.questions.length}))),
          ]),
          const SizedBox(height: 8),
          Text(
              context.tr('practice-camera-duration', {
                'duration': _formatDuration(session.questionSet.durationSeconds)
              }),
              style: TextStyle(color: scheme.onPrimaryContainer)),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: onOpenCamera,
            icon: const Icon(Icons.play_arrow_rounded),
            label: Text(context.tr('practice-enter-camera')),
          ),
          TextButton.icon(
            onPressed: onReviewText,
            icon: const Icon(Icons.edit_note_outlined),
            label: Text(context.tr('practice-review-written')),
          ),
        ]),
      ),
    );
  }

  String _formatDuration(int seconds) {
    final minutes = (seconds / 60).round();
    return '$minutes min';
  }
}

void _openTextPractice(BuildContext context) {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(context.tr('practice-written-history-hint'))),
  );
}

class _DocumentStatusCard extends StatelessWidget {
  const _DocumentStatusCard({required this.document});
  final DocumentStatus document;

  @override
  Widget build(BuildContext context) {
    final ready = document.status == 'READY';
    final failed = document.status == 'FAILED';
    final color = failed
        ? Theme.of(context).colorScheme.error
        : ready
            ? Theme.of(context).colorScheme.primary
            : Theme.of(context).colorScheme.tertiary;
    return Card.outlined(
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        leading: Icon(
            ready
                ? Icons.check_circle_outline
                : failed
                    ? Icons.error_outline
                    : Icons.sync,
            color: color),
        title: Text(document.filename,
            maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(ready
            ? context.tr('practice-document-ready')
            : failed
                ? context.tr('practice-document-failed')
                : context.tr('common-processing')),
        trailing: ready
            ? const Icon(Icons.check, size: 20)
            : failed
                ? Icon(Icons.close, size: 20, color: color)
                : const SizedBox(
                    width: 20, height: 20, child: CircularProgressIndicator()),
      ),
    );
  }
}

class _GeneratingCard extends StatelessWidget {
  const _GeneratingCard();

  @override
  Widget build(BuildContext context) => Card.filled(
        child: ListTile(
          contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          leading: SizedBox(
              width: 24, height: 24, child: CircularProgressIndicator()),
          title: Text(context.tr('practice-building-set')),
          subtitle: Text(context.tr('practice-ai-preparing')),
        ),
      );
}

class _ErrorCard extends StatelessWidget {
  const _ErrorCard({required this.message});
  final String message;

  @override
  Widget build(BuildContext context) => Card.filled(
        color: Theme.of(context).colorScheme.errorContainer,
        child: ListTile(
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          leading: Icon(Icons.warning_amber_outlined,
              color: Theme.of(context).colorScheme.onErrorContainer),
          title: Text(context.tr('common-something-went-wrong'),
              style: TextStyle(
                  color: Theme.of(context).colorScheme.onErrorContainer,
                  fontWeight: FontWeight.w700)),
          subtitle: Text(message,
              style: TextStyle(
                  color: Theme.of(context).colorScheme.onErrorContainer)),
        ),
      );
}

class _QuickStats extends StatelessWidget {
  const _QuickStats({required this.sessions, required this.targetMinutes});
  final int sessions;
  final int targetMinutes;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(
              child: _StatTile(
                  icon: Icons.flag_outlined,
                  label: context.tr('practice-sessions'),
                  value: '$sessions')),
          const SizedBox(width: 12),
          Expanded(
              child: _StatTile(
                  icon: Icons.schedule_outlined,
                  label: context.tr('practice-target'),
                  value: '$targetMinutes min')),
        ],
      );
}

class _StatTile extends StatelessWidget {
  const _StatTile(
      {required this.icon, required this.label, required this.value});
  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Card.outlined(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Icon(icon, color: Theme.of(context).colorScheme.primary),
              const SizedBox(width: 10),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color:
                              Theme.of(context).colorScheme.onSurfaceVariant)),
                  Text(value,
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w800)),
                ],
              ),
            ],
          ),
        ),
      );
}
