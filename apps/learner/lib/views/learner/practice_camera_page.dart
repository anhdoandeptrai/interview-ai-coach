import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';
import 'package:speech_to_text/speech_recognition_result.dart';
import 'package:speech_to_text/speech_to_text.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';

/// Live practice room. Speech-to-text is streamed to the answer field and the
/// text answer is persisted through the same BE answer API as written practice.
class PracticeCameraPage extends StatefulWidget {
  const PracticeCameraPage({
    required this.session,
    required this.onSaveAnswer,
    required this.onCompletePractice,
    super.key,
  });

  final PracticeSession session;
  final Future<void> Function(Question question, String response) onSaveAnswer;
  final Future<void> Function() onCompletePractice;

  @override
  State<PracticeCameraPage> createState() => _PracticeCameraPageState();
}

class _PracticeCameraPageState extends State<PracticeCameraPage> {
  final SpeechToText _speech = SpeechToText();
  CameraController? _camera;
  Timer? _timer;
  late int _remainingSeconds;
  late int _questionIndex;
  String _transcript = '';
  String? _error;
  String? _localeId;
  bool _speechReady = false;
  bool _isListening = false;
  bool _saving = false;
  bool _finishing = false;
  bool _answerSaved = false;
  bool _cameraPaused = false;

  List<Question> get _questions => widget.session.questionSet.questions;
  Question get _question => _questions[_questionIndex];

  @override
  void initState() {
    super.initState();
    _questionIndex = widget.session.currentQuestionOrder
        .clamp(0, widget.session.questionSet.questions.length - 1)
        .toInt();
    _remainingSeconds = widget.session.questionSet.durationSeconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || _remainingSeconds <= 0) return;
      setState(() => _remainingSeconds -= 1);
      if (_remainingSeconds == 0) _stopListening();
    });
    _prepareRoom();
  }

  Future<void> _prepareRoom() async {
    try {
      final cameras = await availableCameras();
      if (cameras.isNotEmpty) {
        final preferred = cameras.where(
            (camera) => camera.lensDirection == CameraLensDirection.front);
        final description =
            preferred.isNotEmpty ? preferred.first : cameras.first;
        final controller = CameraController(
            description, ResolutionPreset.medium,
            enableAudio: false);
        await controller.initialize();
        if (!mounted) {
          await controller.dispose();
        } else {
          setState(() => _camera = controller);
        }
      }
    } on CameraException catch (exception) {
      if (mounted) {
        setState(() => _error =
            '${exception.code}: ${exception.description ?? ''}'.trim());
      }
    }

    try {
      _speechReady = await _speech.initialize(
        onError: (error) {
          if (mounted) setState(() => _error = error.errorMsg);
        },
        onStatus: (status) {
          if (mounted && status == 'notListening') {
            setState(() => _isListening = false);
          }
        },
      );
      if (_speechReady) {
        final locales = await _speech.locales();
        final wanted =
            widget.session.questionSet.language == 'en' ? 'en' : 'vi';
        final matching = locales.where(
            (locale) => locale.localeId.toLowerCase().startsWith(wanted));
        if (matching.isNotEmpty) _localeId = matching.first.localeId;
        if (mounted) setState(() {});
        await _startListening();
      }
    } catch (exception) {
      if (mounted) setState(() => _error = exception.toString());
    }
  }

  Future<void> _startListening() async {
    if (!_speechReady || _isListening || _remainingSeconds == 0) return;
    setState(() {
      _isListening = true;
      _error = null;
    });
    await _speech.listen(
      listenOptions: SpeechListenOptions(
        localeId: _localeId,
        listenMode: ListenMode.dictation,
        partialResults: true,
        listenFor: Duration(seconds: _remainingSeconds),
        pauseFor: const Duration(seconds: 5),
      ),
      onResult: _onSpeechResult,
    );
  }

  void _onSpeechResult(SpeechRecognitionResult result) {
    if (!mounted) return;
    setState(() => _transcript = result.recognizedWords);
  }

  Future<void> _stopListening() async {
    if (!_isListening) return;
    await _speech.stop();
    if (mounted) setState(() => _isListening = false);
  }

  Future<void> _submitAnswer() async {
    final response = _transcript.trim();
    if (response.isEmpty || _saving) {
      if (mounted) {
        setState(() => _error = context.tr('live-camera-empty-answer'));
      }
      return;
    }
    await _stopListening();
    setState(() => _saving = true);
    try {
      await widget.onSaveAnswer(_question, response);
      if (!mounted) return;
      setState(() => _answerSaved = true);
      if (_questionIndex < _questions.length - 1) {
        setState(() {
          _questionIndex += 1;
          _transcript = '';
          _saving = false;
          _error = null;
          _answerSaved = false;
        });
        await _startListening();
      } else {
        setState(() => _saving = false);
      }
    } catch (exception) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = exception.toString();
        });
      }
    } finally {
      if (mounted && _saving) setState(() => _saving = false);
    }
  }

  Future<void> _finish() async {
    if (_finishing) return;
    setState(() => _finishing = true);
    await _stopListening();
    await widget.onCompletePractice();
    if (mounted) Navigator.of(context).pop();
  }

  Future<void> _toggleCamera() async {
    final camera = _camera;
    if (camera == null || !camera.value.isInitialized) return;
    if (_cameraPaused) {
      await camera.resumePreview();
    } else {
      await camera.pausePreview();
    }
    if (mounted) setState(() => _cameraPaused = !_cameraPaused);
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final progress = (_questionIndex + 1) / _questions.length;
    return Scaffold(
      backgroundColor: scheme.surface,
      appBar: AppBar(
        leading: IconButton(
            tooltip: context.tr('common-close'),
            onPressed: _finishing ? null : () => Navigator.of(context).pop(),
            icon: const Icon(Icons.close_rounded)),
        titleSpacing: 0,
        title: Row(children: [
          Flexible(
              child: Text(
                  context.tr(widget.session.questionSet.language == 'en'
                      ? 'practice-language-en'
                      : 'practice-language-vi'),
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelLarge)),
          const SizedBox(width: 10),
          Icon(Icons.timer_outlined, size: 17, color: scheme.primary),
          const SizedBox(width: 4),
          Text(_formatTime(_remainingSeconds),
              style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color: scheme.primary, fontWeight: FontWeight.w800)),
        ]),
        actions: [
          Padding(
              padding: const EdgeInsets.only(right: 16),
              child: Text('${_questionIndex + 1}/${_questions.length}',
                  style: Theme.of(context).textTheme.labelLarge)),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
          children: [
            Row(children: [
              Expanded(
                  child: Text('${_questionIndex + 1}/${_questions.length}',
                      style: Theme.of(context).textTheme.labelLarge)),
              Text(
                  context.tr(widget.session.questionSet.mode == 'PRESENTATION'
                      ? 'practice-presentation-mode'
                      : 'practice-interview-mode'),
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                      color: scheme.primary, fontWeight: FontWeight.w800)),
            ]),
            const SizedBox(height: 8),
            LinearProgressIndicator(
                value: progress,
                minHeight: 8,
                borderRadius: BorderRadius.circular(8)),
            const SizedBox(height: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(28),
              child: AspectRatio(
                // Keep the user-facing frame portrait even when the camera
                // sensor reports a landscape preview size.
                aspectRatio: 3 / 4,
                child: _camera?.value.isInitialized == true
                    ? FittedBox(
                        fit: BoxFit.cover,
                        clipBehavior: Clip.hardEdge,
                        child: SizedBox(
                          width: _camera!.value.previewSize?.height ?? 4,
                          height: _camera!.value.previewSize?.width ?? 3,
                          child: CameraPreview(_camera!),
                        ),
                      )
                    : ColoredBox(
                        color: scheme.inverseSurface,
                        child: Center(
                            child: Icon(Icons.videocam_outlined,
                                size: 52, color: scheme.onInverseSurface))),
              ),
            ),
            const SizedBox(height: 12),
            Wrap(spacing: 8, runSpacing: 8, children: [
              _StatusChip(
                  icon: Icons.videocam_outlined,
                  label: context.tr('live-camera-camera-ready'),
                  active: _camera?.value.isInitialized == true),
              _StatusChip(
                  icon: Icons.mic_none_rounded,
                  label: context.tr(_isListening
                      ? 'live-camera-mic-listening'
                      : 'live-camera-mic-idle'),
                  active: _isListening),
              _StatusChip(
                  icon: Icons.auto_awesome_outlined,
                  label: context.tr('live-camera-vision-pending'),
                  active: false),
            ]),
            const SizedBox(height: 14),
            Card.outlined(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(context.tr('live-camera-ai-signals'),
                        style: Theme.of(context)
                            .textTheme
                            .titleSmall
                            ?.copyWith(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 10),
                    Row(children: [
                      Expanded(
                          child: AppSignalTile(
                              icon: Icons.graphic_eq_rounded,
                              label: context.tr('live-camera-voice-signal'),
                              value: context.tr('live-camera-model-pending'))),
                      const SizedBox(width: 8),
                      Expanded(
                          child: AppSignalTile(
                              icon: Icons.face_retouching_natural_rounded,
                              label:
                                  context.tr('live-camera-expression-signal'),
                              value: context.tr('live-camera-model-pending'))),
                      const SizedBox(width: 8),
                      Expanded(
                          child: AppSignalTile(
                              icon: Icons.visibility_outlined,
                              label: context.tr('live-camera-eye-signal'),
                              value: context.tr('live-camera-model-pending'))),
                    ]),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            Card.filled(
              color: scheme.primaryContainer,
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_question.category.toUpperCase(),
                          style: Theme.of(context)
                              .textTheme
                              .labelMedium
                              ?.copyWith(
                                  color: scheme.primary,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 1)),
                      const SizedBox(height: 8),
                      Text(_question.prompt,
                          style: Theme.of(context)
                              .textTheme
                              .titleLarge
                              ?.copyWith(
                                  color: scheme.onPrimaryContainer,
                                  fontWeight: FontWeight.w800,
                                  height: 1.2)),
                    ]),
              ),
            ),
            const SizedBox(height: 12),
            Card.outlined(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        Icon(Icons.textsms_outlined, color: scheme.primary),
                        const SizedBox(width: 8),
                        Expanded(
                            child: Text(
                                context.tr('live-camera-transcript-title'),
                                style: Theme.of(context)
                                    .textTheme
                                    .titleMedium
                                    ?.copyWith(fontWeight: FontWeight.w800)))
                      ]),
                      const SizedBox(height: 8),
                      Text(
                          _transcript.isEmpty
                              ? context.tr('live-camera-transcript-hint')
                              : _transcript,
                          style: Theme.of(context)
                              .textTheme
                              .bodyLarge
                              ?.copyWith(
                                  color: _transcript.isEmpty
                                      ? scheme.onSurfaceVariant
                                      : scheme.onSurface,
                                  height: 1.4)),
                      if (_answerSaved) ...[
                        const SizedBox(height: 10),
                        Row(children: [
                          Icon(Icons.cloud_done_outlined,
                              size: 18, color: scheme.primary),
                          const SizedBox(width: 6),
                          Text(context.tr('live-camera-answer-saved'),
                              style: TextStyle(
                                  color: scheme.primary,
                                  fontWeight: FontWeight.w700)),
                        ]),
                      ],
                    ]),
              ),
            ),
            if (_error != null) ...[
              const SizedBox(height: 10),
              Text(_error!, style: TextStyle(color: scheme.error)),
            ],
            const SizedBox(height: 14),
            Row(children: [
              Expanded(
                  child: OutlinedButton.icon(
                      onPressed: _toggleCamera,
                      icon: Icon(_cameraPaused
                          ? Icons.videocam_off_outlined
                          : Icons.videocam_outlined),
                      label: Text(context.tr(_cameraPaused
                          ? 'live-camera-camera-off'
                          : 'live-camera-camera-on')))),
              const SizedBox(width: 10),
              Expanded(
                  child: FilledButton.icon(
                      onPressed: _speechReady && !_isListening
                          ? _startListening
                          : _stopListening,
                      icon: Icon(_isListening
                          ? Icons.stop_rounded
                          : Icons.mic_rounded),
                      label: Text(context.tr(_isListening
                          ? 'live-camera-stop-speaking'
                          : 'live-camera-start-speaking')))),
            ]),
            const SizedBox(height: 10),
            SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                    onPressed: _saving ? null : _submitAnswer,
                    icon: _saving
                        ? const SizedBox.square(
                            dimension: 18,
                            child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.arrow_forward_rounded),
                    label: Text(context.tr(
                        _questionIndex == _questions.length - 1
                            ? 'live-camera-save-answer'
                            : 'live-camera-submit-answer')))),
            const SizedBox(height: 8),
            SizedBox(
                width: double.infinity,
                child: TextButton.icon(
                    onPressed: _finishing ? null : _finish,
                    icon: const Icon(Icons.check_circle_outline),
                    label: Text(context.tr('live-camera-finish')))),
          ],
        ),
      ),
    );
  }

  String _formatTime(int seconds) =>
      '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';

  @override
  void dispose() {
    _timer?.cancel();
    _speech.cancel();
    _camera?.dispose();
    super.dispose();
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip(
      {required this.icon, required this.label, required this.active});
  final IconData icon;
  final String label;
  final bool active;

  @override
  Widget build(BuildContext context) => Chip(
        avatar: Icon(icon,
            size: 16,
            color: active
                ? Theme.of(context).colorScheme.primary
                : Theme.of(context).colorScheme.onSurfaceVariant),
        label: Text(label),
      );
}
