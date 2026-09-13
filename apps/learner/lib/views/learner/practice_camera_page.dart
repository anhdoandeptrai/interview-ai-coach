import 'dart:async';
import 'dart:typed_data';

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
    this.onUploadMedia,
    required this.onCompletePractice,
    super.key,
  });

  final PracticeSession session;
  final Future<void> Function(Question question, String response) onSaveAnswer;
  final Future<void> Function(Uint8List bytes, {String mime})? onUploadMedia;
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
  bool _recording = false;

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
          try {
            await controller.startVideoRecording();
            if (mounted) setState(() => _recording = true);
          } on CameraException {
            // The simulator may expose a preview without a recording input.
            // Speech-to-text and the practice flow remain usable in that case.
          }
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
    await _stopAndUploadMedia();
    await widget.onCompletePractice();
    if (mounted) Navigator.of(context).pop();
  }

  Future<void> _stopAndUploadMedia() async {
    final camera = _camera;
    if (!_recording || camera == null || widget.onUploadMedia == null) return;
    try {
      final file = await camera.stopVideoRecording();
      if (mounted) setState(() => _recording = false);
      final bytes = await file.readAsBytes();
      if (bytes.isNotEmpty) {
        await widget.onUploadMedia!(bytes, mime: 'video/mp4');
      }
    } on CameraException catch (exception) {
      if (mounted) {
        setState(() => _error =
            '${exception.code}: ${exception.description ?? ''}'.trim());
      }
    }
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
    final presentation = widget.session.questionSet.mode == 'PRESENTATION';
    return Scaffold(
      backgroundColor: scheme.surface,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
          children: [
            Row(children: [
              IconButton(
                tooltip: context.tr('common-close'),
                onPressed:
                    _finishing ? null : () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close_rounded),
              ),
              Expanded(
                child: Text(
                  context.tr(presentation
                      ? 'practice-presentation-mode'
                      : 'practice-interview-mode'),
                  textAlign: TextAlign.center,
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.w900),
                ),
              ),
              Icon(Icons.language_rounded, size: 18, color: scheme.primary),
              const SizedBox(width: 4),
              Text(
                context.tr(widget.session.questionSet.language == 'en'
                    ? 'practice-language-en'
                    : 'practice-language-vi'),
                style: Theme.of(context)
                    .textTheme
                    .labelMedium
                    ?.copyWith(fontWeight: FontWeight.w700),
              ),
            ]),
            Row(children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: LinearProgressIndicator(value: progress, minHeight: 7),
                ),
              ),
              const SizedBox(width: 12),
              Text('${_questionIndex + 1}/${_questions.length}',
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      color: scheme.onSurfaceVariant,
                      fontWeight: FontWeight.w800)),
              const SizedBox(width: 10),
              DecoratedBox(
                decoration: BoxDecoration(
                    color: scheme.primaryContainer,
                    borderRadius: BorderRadius.circular(12)),
                child: Padding(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  child: Row(children: [
                    Icon(Icons.timer_outlined, size: 15, color: scheme.primary),
                    const SizedBox(width: 4),
                    Text(_formatTime(_remainingSeconds),
                        style: TextStyle(
                            color: scheme.onPrimaryContainer,
                            fontWeight: FontWeight.w800)),
                  ]),
                ),
              ),
            ]),
            const SizedBox(height: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(26),
              child: AspectRatio(
                // Portrait-first frame for the phone front camera. The
                // analysis pills stay inside this same visual surface.
                aspectRatio: 3 / 4,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    _camera?.value.isInitialized == true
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
                    Positioned(
                      top: 12,
                      right: 12,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          AppLiveSignalPill(
                              icon: Icons.graphic_eq_rounded,
                              label: context.tr('live-camera-voice-signal'),
                              value: context.tr(_isListening
                                  ? 'live-camera-mic-listening'
                                  : 'live-camera-mic-idle'),
                              active: _isListening),
                          const SizedBox(height: 8),
                          AppLiveSignalPill(
                              icon: Icons.face_retouching_natural_rounded,
                              label:
                                  context.tr('live-camera-expression-signal'),
                              value: context.tr('live-camera-model-pending')),
                          const SizedBox(height: 8),
                          AppLiveSignalPill(
                              icon: Icons.visibility_outlined,
                              label: context.tr('live-camera-eye-signal'),
                              value: context.tr('live-camera-model-pending')),
                        ],
                      ),
                    ),
                    Positioned(
                      left: 14,
                      bottom: 14,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: .42),
                            borderRadius: BorderRadius.circular(12)),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 7),
                          child: Row(children: [
                            Container(
                                width: 8,
                                height: 8,
                                decoration: const BoxDecoration(
                                    color: Color(0xFFE14D73),
                                    shape: BoxShape.circle)),
                            const SizedBox(width: 6),
                            Text(context.tr('live-camera-camera-ready'),
                                style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700)),
                          ]),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (presentation) ...[
              const SizedBox(height: 10),
              SizedBox(
                height: 48,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: 4,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (_, index) => Container(
                    width: 64,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                        color: index == 0
                            ? scheme.primaryContainer
                            : scheme.surfaceContainerHighest,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                            color: index == 0
                                ? scheme.primary
                                : scheme.outlineVariant)),
                    child: Text('${index + 1}',
                        style: TextStyle(
                            color: index == 0
                                ? scheme.onPrimaryContainer
                                : scheme.onSurfaceVariant,
                            fontWeight: FontWeight.w800)),
                  ),
                ),
              ),
            ],
            const SizedBox(height: 12),
            Card.outlined(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        Expanded(
                          child: Text(context.tr('live-camera-title'),
                              style: Theme.of(context)
                                  .textTheme
                                  .labelMedium
                                  ?.copyWith(
                                      color: scheme.primary,
                                      fontWeight: FontWeight.w900)),
                        ),
                        Icon(Icons.bookmark_border_rounded,
                            size: 20, color: scheme.onSurfaceVariant),
                      ]),
                      const SizedBox(height: 8),
                      Text(_question.prompt,
                          style: Theme.of(context)
                              .textTheme
                              .titleMedium
                              ?.copyWith(
                                  color: scheme.onSurface,
                                  fontWeight: FontWeight.w800,
                                  height: 1.25)),
                    ]),
              ),
            ),
            const SizedBox(height: 12),
            Card.outlined(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        Icon(Icons.graphic_eq_rounded, color: scheme.primary),
                        const SizedBox(width: 8),
                        Expanded(
                            child: Text(
                                context.tr('live-camera-transcript-title'),
                                style: Theme.of(context)
                                    .textTheme
                                    .titleMedium
                                    ?.copyWith(fontWeight: FontWeight.w800))),
                        if (_isListening)
                          Container(
                              width: 8,
                              height: 8,
                              decoration: const BoxDecoration(
                                  color: Color(0xFF35A66F),
                                  shape: BoxShape.circle)),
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
              _CircleControl(
                icon: _cameraPaused
                    ? Icons.videocam_off_outlined
                    : Icons.videocam_outlined,
                onTap: () => _toggleCamera(),
                tooltip: context.tr(_cameraPaused
                    ? 'live-camera-camera-off'
                    : 'live-camera-camera-on'),
              ),
              const SizedBox(width: 10),
              _CircleControl(
                icon: _isListening
                    ? Icons.pause_rounded
                    : Icons.play_arrow_rounded,
                onTap: () =>
                    _isListening ? _stopListening() : _startListening(),
                tooltip: context.tr(_isListening
                    ? 'live-camera-stop-speaking'
                    : 'live-camera-start-speaking'),
              ),
              const SizedBox(width: 10),
              DecoratedBox(
                decoration: BoxDecoration(
                    color:
                        _isListening ? scheme.primary : scheme.primaryContainer,
                    shape: BoxShape.circle),
                child: IconButton(
                  onPressed: _speechReady && !_saving
                      ? () =>
                          _isListening ? _stopListening() : _startListening()
                      : null,
                  icon: Icon(Icons.mic_rounded,
                      color: _isListening
                          ? scheme.onPrimary
                          : scheme.onPrimaryContainer),
                  iconSize: 28,
                  padding: const EdgeInsets.all(14),
                  tooltip: context.tr(_isListening
                      ? 'live-camera-stop-speaking'
                      : 'live-camera-start-speaking'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton.icon(
                  onPressed: _saving ? null : _submitAnswer,
                  icon: _saving
                      ? const SizedBox.square(
                          dimension: 18,
                          child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.arrow_forward_rounded),
                  label: Text(context.tr(presentation
                      ? 'live-camera-submit-answer'
                      : (_questionIndex == _questions.length - 1
                          ? 'live-camera-save-answer'
                          : 'live-camera-submit-answer'))),
                ),
              ),
            ]),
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

class _CircleControl extends StatelessWidget {
  const _CircleControl(
      {required this.icon, required this.onTap, required this.tooltip});

  final IconData icon;
  final VoidCallback onTap;
  final String tooltip;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.surfaceContainerHighest,
            shape: BoxShape.circle,
            border: Border.all(
                color: Theme.of(context).colorScheme.outlineVariant)),
        child: IconButton(
          onPressed: onTap,
          icon: Icon(icon),
          tooltip: tooltip,
          padding: const EdgeInsets.all(13),
        ),
      );
}
