import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';

class PracticeCameraPage extends StatefulWidget {
  const PracticeCameraPage({
    required this.session,
    required this.onCaptureVideo,
    required this.onCompletePractice,
    super.key,
  });

  final PracticeSession session;
  final Future<void> Function() onCaptureVideo;
  final Future<void> Function() onCompletePractice;

  @override
  State<PracticeCameraPage> createState() => _PracticeCameraPageState();
}

class _PracticeCameraPageState extends State<PracticeCameraPage> {
  Timer? _timer;
  late int _remainingSeconds;

  @override
  void initState() {
    super.initState();
    _remainingSeconds = widget.session.questionSet.durationSeconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      if (_remainingSeconds <= 0) {
        _timer?.cancel();
        return;
      }
      setState(() => _remainingSeconds -= 1);
    });
  }

  @override
  Widget build(BuildContext context) {
    final questions = widget.session.questionSet.questions;
    final index = widget.session.currentQuestionOrder.clamp(0, questions.length - 1).toInt();
    final question = questions[index];
    final presentation = widget.session.questionSet.mode == 'PRESENTATION';
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: Text(context.tr(presentation ? 'practice-presentation-studio' : 'practice-interview-camera')),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Chip(avatar: const Icon(Icons.timer_outlined, size: 16), label: Text(_formatTime(_remainingSeconds))),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
          children: [
            Row(children: [
              Expanded(child: Text('${index + 1} of ${questions.length}', style: Theme.of(context).textTheme.labelLarge)),
              Text(context.tr(presentation ? 'practice-present' : 'practice-answer'), style: Theme.of(context).textTheme.labelMedium?.copyWith(color: scheme.primary, fontWeight: FontWeight.w800, letterSpacing: 1)),
            ]),
            const SizedBox(height: 8),
            LinearProgressIndicator(value: (index + 1) / questions.length, minHeight: 8, borderRadius: BorderRadius.circular(8)),
            const SizedBox(height: 20),
            Card.filled(
              color: scheme.primaryContainer,
              child: Padding(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(question.category.toUpperCase(), style: Theme.of(context).textTheme.labelMedium?.copyWith(color: scheme.primary, fontWeight: FontWeight.w800, letterSpacing: 1)),
                const SizedBox(height: 10),
                Text(question.prompt, style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: scheme.onPrimaryContainer, fontWeight: FontWeight.w800, height: 1.2)),
              ])),
            ),
            const SizedBox(height: 18),
            Container(
              height: 260,
              decoration: BoxDecoration(color: scheme.inverseSurface, borderRadius: BorderRadius.circular(28)),
              child: Stack(alignment: Alignment.center, children: [
                Icon(Icons.videocam_outlined, size: 56, color: scheme.onInverseSurface.withValues(alpha: .8)),
                Positioned(left: 16, top: 16, child: Chip(label: Text(context.tr(presentation ? 'practice-presentation-mode' : 'practice-interview-mode')))),
                Positioned(right: 16, bottom: 16, child: Icon(Icons.mic_none_rounded, color: scheme.onInverseSurface)),
              ]),
            ),
            const SizedBox(height: 16),
            Text(context.tr('practice-camera-review-hint'), style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant)),
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: _remainingSeconds == 0 ? null : widget.onCaptureVideo,
              icon: const Icon(Icons.fiber_manual_record_rounded),
              label: Text(context.tr(_remainingSeconds == 0 ? 'practice-time-up' : 'practice-open-camera')),
            ),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: widget.onCompletePractice,
              icon: const Icon(Icons.check_rounded),
              label: Text(context.tr('practice-finish-score')),
            ),
          ],
        ),
      ),
    );
  }

  String _formatTime(int seconds) {
    final minutes = seconds ~/ 60;
    final remainder = seconds % 60;
    return '$minutes:${remainder.toString().padLeft(2, '0')}';
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }
}
