import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:speech_to_text/speech_recognition_result.dart';
import 'package:speech_to_text/speech_to_text.dart';

import '../../core/api/api_client.dart';
import '../../core/coaching/live_expression_labels.dart';
import '../../core/coaching/realtime_coaching.dart';
import '../../core/i18n/app_localizations.dart';

/// Live practice room. Speech-to-text is streamed to the answer field and the
/// text answer is persisted through the same BE answer API as written practice.
class PracticeCameraPage extends StatefulWidget {
  const PracticeCameraPage({
    required this.session,
    required this.onSaveAnswer,
    required this.onSubmitCoachingSummary,
    required this.onCompletePractice,
    required this.onCancelPractice,
    super.key,
  });

  final PracticeSession session;
  final Future<void> Function(Question question, String response) onSaveAnswer;
  final Future<void> Function(RealtimeCoachingSummary summary)
      onSubmitCoachingSummary;

  /// Returns true once the session itself is complete. Evaluation may still be
  /// queued or failed and is handled from the result page.
  final Future<bool> Function() onCompletePractice;
  final Future<void> Function() onCancelPractice;

  @override
  State<PracticeCameraPage> createState() => _PracticeCameraPageState();
}

class _PracticeCameraPageState extends State<PracticeCameraPage>
    with WidgetsBindingObserver {
  final SpeechToText _speech = SpeechToText();
  final TextEditingController _transcriptController = TextEditingController();
  CameraController? _camera;
  RealtimeCoachingEngine? _coaching;
  StreamSubscription<RealtimeFocusCue>? _coachingFocusCues;
  StreamSubscription<FacialExpressionPrediction>? _coachingExpressions;
  Timer? _timer;
  late int _remainingSeconds;
  late int _questionIndex;
  String? _error;
  String? _localeId;
  String _recognizedPrefix = '';
  bool _speechReady = false;
  bool _isListening = false;
  bool _saving = false;
  bool _finishing = false;
  bool _answerSaved = false;
  bool _savedDuringRoom = false;
  bool _preparingRoom = false;
  bool _leaving = false;
  RealtimeFocusCue _liveFocusCue = RealtimeFocusCue.unavailable;
  FacialExpressionPrediction _liveExpression =
      FacialExpressionPrediction.uncertain;
  RealtimeCoachingSummary? _finalCoachingSummary;
  String? _savedResponse;
  late final DateTime _startedAt;

  List<Question> get _questions => widget.session.questionSet.questions;
  Question get _question => _questions[_questionIndex];
  bool get _isCurrentAnswerSaved =>
      _savedResponse != null &&
      _transcriptController.text.trim() == _savedResponse;

  void _handleTranscriptChanged() {
    final saved = _isCurrentAnswerSaved;
    if (!mounted || saved == _answerSaved) return;
    setState(() => _answerSaved = saved);
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _startedAt = widget.session.createdAt ?? DateTime.now();
    _questionIndex = widget.session.currentQuestionOrder
        .clamp(0, widget.session.questionSet.questions.length - 1)
        .toInt();
    final elapsed = DateTime.now().difference(_startedAt).inSeconds;
    _remainingSeconds = (widget.session.questionSet.durationSeconds - elapsed)
        .clamp(0, widget.session.questionSet.durationSeconds)
        .toInt();
    SessionAnswer? currentAnswer;
    for (final answer in widget.session.answers) {
      if (answer.questionId == _question.id) {
        currentAnswer = answer;
        break;
      }
    }
    if (currentAnswer != null) {
      _savedResponse = currentAnswer.response;
      _transcriptController.text = currentAnswer.response;
    }
    _transcriptController.addListener(_handleTranscriptChanged);
    _answerSaved = _isCurrentAnswerSaved;
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || _remainingSeconds <= 0) return;
      setState(() => _remainingSeconds -= 1);
      if (_remainingSeconds == 0) _stopListening();
    });
    _prepareRoom();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused) {
      unawaited(_pauseCoachingForLifecycle());
    } else if (state == AppLifecycleState.resumed &&
        mounted &&
        !_finishing &&
        !_leaving) {
      unawaited(_resumeCoachingForLifecycle());
    }
  }

  Future<void> _pauseCoachingForLifecycle() async {
    await _stopListening();
    try {
      await _coaching?.stop();
    } catch (_) {}
  }

  Future<void> _resumeCoachingForLifecycle() async {
    try {
      if (_camera?.value.isInitialized == true &&
          !(_coaching?.isRunning ?? false)) {
        await _coaching?.start();
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error = context.tr('live-camera-resume-error'));
      }
    }
  }

  Future<void> _prepareRoom() async {
    if (_preparingRoom || !mounted || _leaving) return;
    _preparingRoom = true;
    CameraController? preparingCamera;
    try {
      try {
        final cameras = await availableCameras();
        if (!mounted || _leaving) return;
        if (cameras.isNotEmpty) {
          final preferred = cameras.where(
              (camera) => camera.lensDirection == CameraLensDirection.front);
          final description =
              preferred.isNotEmpty ? preferred.first : cameras.first;
          final controller = CameraController(
              description, ResolutionPreset.medium,
              enableAudio: false,
              imageFormatGroup: defaultTargetPlatform == TargetPlatform.iOS
                  ? ImageFormatGroup.bgra8888
                  : ImageFormatGroup.yuv420);
          preparingCamera = controller;
          await controller.initialize();
          if (!mounted || _leaving) {
            try {
              await controller.dispose();
            } catch (_) {}
            preparingCamera = null;
            return;
          }
          setState(() => _camera = controller);
          preparingCamera = null;
          _coaching = createRealtimeCoachingEngine(
              camera: controller, cameraDescription: description);
          _coachingFocusCues = _coaching!.focusCues.listen((cue) {
            if (!mounted || cue == _liveFocusCue) return;
            setState(() {
              _liveFocusCue = cue;
            });
          });
          _coachingExpressions = _coaching!.expressions.listen((prediction) {
            if (!mounted ||
                prediction.expression == _liveExpression.expression) {
              return;
            }
            setState(() => _liveExpression = prediction);
          });
          await _coaching!.start();
        } else {
          setState(() => _error = context.tr('live-camera-no-camera'));
        }
      } on CameraException catch (exception) {
        try {
          await preparingCamera?.dispose();
        } catch (_) {}
        if (mounted) {
          final denied = exception.code.toLowerCase().contains('denied') ||
              exception.code.toLowerCase().contains('access');
          setState(() => _error = context.tr(denied
              ? 'live-camera-camera-permission'
              : 'live-camera-camera-start-error'));
        }
      } catch (_) {
        try {
          await preparingCamera?.dispose();
        } catch (_) {}
        if (mounted) {
          setState(() => _error = context.tr('live-camera-open-error'));
        }
      }

      if (!mounted || _leaving) return;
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
          if (!mounted || _leaving) return;
          setState(() {});
        }
      } catch (exception) {
        if (mounted) setState(() => _error = exception.toString());
      }
    } finally {
      _preparingRoom = false;
    }
  }

  Future<void> _startListening() async {
    if (!mounted ||
        _leaving ||
        _finishing ||
        !_speechReady ||
        _isListening ||
        _remainingSeconds == 0) {
      return;
    }
    setState(() {
      _isListening = true;
      _error = null;
      _recognizedPrefix = _transcriptController.text.trim();
    });
    try {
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
    } catch (_) {
      if (mounted) {
        setState(() {
          _isListening = false;
          _error = context.tr('live-camera-speech-start-error');
        });
      }
    }
  }

  void _onSpeechResult(SpeechRecognitionResult result) {
    if (!mounted) return;
    final words = result.recognizedWords.trim();
    final transcript = _recognizedPrefix.isEmpty
        ? words
        : words.isEmpty
            ? _recognizedPrefix
            : '$_recognizedPrefix $words';
    _coaching?.recordTranscript(transcript);
    _transcriptController.value = TextEditingValue(
      text: transcript,
      selection: TextSelection.collapsed(offset: transcript.length),
    );
  }

  Future<void> _stopListening() async {
    if (!_isListening) return;
    try {
      await _speech.stop();
    } catch (_) {
      if (mounted) {
        setState(() => _error = context.tr('live-camera-speech-stop-error'));
      }
    } finally {
      if (mounted) setState(() => _isListening = false);
    }
  }

  Future<void> _submitAnswer() async {
    if (_saving || _finishing || _leaving) return;
    await _stopListening();
    if (!mounted) return;
    final response = _transcriptController.text.trim();
    if (response.isEmpty) {
      if (mounted) {
        setState(() => _error = context.tr('live-camera-empty-answer'));
      }
      return;
    }
    setState(() => _saving = true);
    try {
      await widget.onSaveAnswer(_question, response);
      if (!mounted) return;
      _savedResponse = response;
      _savedDuringRoom = true;
      setState(() => _answerSaved = true);
      if (_questionIndex < _questions.length - 1) {
        setState(() {
          _questionIndex += 1;
          _savedResponse = null;
          _savedDuringRoom = false;
          _saving = false;
          _error = null;
          _answerSaved = false;
        });
        _coaching?.beginResponse();
        _transcriptController.clear();
        _recognizedPrefix = '';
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
    if (_finishing || _saving || _leaving || !mounted) return;
    setState(() => _finishing = true);
    await _stopListening();
    if (!mounted) return;
    final response = _transcriptController.text.trim();
    if (response.isEmpty && _savedResponse != null) {
      setState(() {
        _finishing = false;
        _error = context.tr('live-camera-empty-answer');
      });
      return;
    }
    if (response.isNotEmpty &&
        (!_savedDuringRoom || response != _savedResponse)) {
      try {
        await widget.onSaveAnswer(_question, response);
        _savedResponse = response;
        _savedDuringRoom = true;
        _answerSaved = true;
      } catch (exception) {
        if (mounted) {
          setState(() {
            _finishing = false;
            _error = exception.toString();
          });
        }
        return;
      }
    }
    try {
      final durationMs = DateTime.now().difference(_startedAt).inMilliseconds;
      final coaching = _coaching;
      await coaching?.stop();
      if (widget.session.coachingSummary == null) {
        _finalCoachingSummary ??= coaching?.summary(
              durationMs: durationMs,
            ) ??
            RealtimeCoachingSummary(
              featureSetVersion: 'realtime-coaching.v2',
              modelVersion: 'on-device-coaching.v2-gaze-posture-v1',
              durationMs: durationMs < 1000 ? 1000 : durationMs,
              framesAnalyzed: 0,
              confidence: 0,
            );
        // Reuse the exact aggregate/idempotency payload across retries. If the
        // app is reopened after the server saved it, the room receives that
        // persisted summary and skips this submission entirely.
        await widget.onSubmitCoachingSummary(_finalCoachingSummary!);
      }
      final completed = await widget.onCompletePractice();
      if (!completed) {
        if (mounted) {
          setState(() {
            _finishing = false;
            _error = context.tr('live-camera-completion-failed');
          });
        }
        return;
      }
      if (mounted) Navigator.of(context).pop();
    } catch (exception) {
      if (mounted) {
        setState(() {
          _finishing = false;
          _error = exception.toString();
        });
      }
    }
  }

  Future<void> _confirmExit() async {
    if (_finishing || _leaving || !mounted) return;
    final leave = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        scrollable: true,
        title: Text(context.tr('live-camera-exit-title')),
        content: Text(context.tr('live-camera-exit-message')),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(context.tr('common-cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(context.tr('live-camera-exit-action')),
          ),
        ],
      ),
    );
    if (leave != true || !mounted) return;
    setState(() => _leaving = true);
    await _stopListening();
    final response = _transcriptController.text.trim();
    if (response.isNotEmpty && response != _savedResponse) {
      _transcriptController.clear();
      _recognizedPrefix = '';
    }
    try {
      await _coaching?.stop();
    } catch (_) {}
    await widget.onCancelPractice();
    if (mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final questionCount = _questions.length;
    final progress = (_questionIndex + 1) / questionCount;
    final isLastQuestion = _questionIndex == questionCount - 1;
    final presentation = widget.session.questionSet.mode == 'PRESENTATION';
    final camera = _camera;
    final cameraReady = camera?.value.isInitialized == true;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) unawaited(_confirmExit());
      },
      child: Scaffold(
        backgroundColor: Colors.black,
        body: AnnotatedRegion<SystemUiOverlayStyle>(
          value: SystemUiOverlayStyle.light.copyWith(
            statusBarColor: Colors.transparent,
            systemNavigationBarColor: Colors.black,
            systemNavigationBarIconBrightness: Brightness.light,
          ),
          child: MediaQuery.sizeOf(context).width < 360 ||
                  MediaQuery.textScalerOf(context).scale(14) > 17 ||
                  MediaQuery.sizeOf(context).height < 600
              ? _buildAccessibleRoom(camera, cameraReady: cameraReady)
              : Stack(
                  fit: StackFit.expand,
                  children: [
                    _buildCameraPreview(camera, cameraReady: cameraReady),
                    SafeArea(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(12, 2, 12, 8),
                        child: Column(
                          children: [
                            SizedBox(
                              height: 48,
                              child: Row(children: [
                                IconButton(
                                  tooltip: context.tr('common-close'),
                                  onPressed: _finishing || _leaving
                                      ? null
                                      : _confirmExit,
                                  icon: const Icon(Icons.close_rounded,
                                      color: Colors.white),
                                ),
                                Expanded(
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                          context.tr(presentation
                                              ? 'practice-presentation-mode'
                                              : 'practice-interview-mode'),
                                          style: Theme.of(context)
                                              .textTheme
                                              .titleSmall
                                              ?.copyWith(
                                                  color: Colors.white,
                                                  fontWeight: FontWeight.w800)),
                                      Text(
                                          context.tr(
                                              'live-camera-question-progress', {
                                            'current': _questionIndex + 1,
                                            'total': questionCount,
                                          }),
                                          style: Theme.of(context)
                                              .textTheme
                                              .labelSmall
                                              ?.copyWith(
                                                  color: Colors.white70)),
                                    ],
                                  ),
                                ),
                                DecoratedBox(
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: .6),
                                    borderRadius: BorderRadius.circular(99),
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 8, vertical: 6),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Container(
                                          width: 7,
                                          height: 7,
                                          decoration: const BoxDecoration(
                                            color: Color(0xFF65D49B),
                                            shape: BoxShape.circle,
                                          ),
                                        ),
                                        const SizedBox(width: 5),
                                        Text(
                                          context.tr(cameraReady
                                              ? 'live-camera-live'
                                              : 'live-camera-camera-pending'),
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 9,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                const Icon(Icons.timer_outlined,
                                    size: 17, color: Colors.white),
                                const SizedBox(width: 4),
                                Text(_formatTime(_remainingSeconds),
                                    style: Theme.of(context)
                                        .textTheme
                                        .labelLarge
                                        ?.copyWith(
                                            color: Colors.white,
                                            fontWeight: FontWeight.w800)),
                                IconButton(
                                  tooltip: context.tr('live-camera-finish'),
                                  onPressed: _finishing || _saving || _leaving
                                      ? null
                                      : _finish,
                                  icon: const Icon(Icons.check_rounded,
                                      color: Colors.white),
                                ),
                              ]),
                            ),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(99),
                              child: LinearProgressIndicator(
                                value: progress,
                                minHeight: 4,
                                color: Colors.white,
                                backgroundColor: Colors.white38,
                              ),
                            ),
                            const Spacer(),
                            Row(children: [
                              Expanded(
                                child: FilledButton.icon(
                                  onPressed: !_speechReady ||
                                          _saving ||
                                          _remainingSeconds == 0
                                      ? null
                                      : () => _isListening
                                          ? _stopListening()
                                          : _startListening(),
                                  icon: Icon(
                                      _isListening
                                          ? Icons.stop_rounded
                                          : Icons.mic_rounded,
                                      size: 20),
                                  label: Text(
                                      context.tr(_isListening
                                          ? 'live-camera-stop-speaking'
                                          : 'live-camera-tap-to-speak'),
                                      maxLines: 1,
                                      style: const TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800)),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: _isListening
                                        ? scheme.error
                                        : scheme.primary,
                                    foregroundColor: Colors.white,
                                    disabledBackgroundColor:
                                        scheme.primary.withValues(alpha: .72),
                                    disabledForegroundColor: Colors.white70,
                                    minimumSize: const Size.fromHeight(58),
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 5),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                  child: FilledButton.icon(
                                onPressed: _saving || _finishing || _leaving
                                    ? null
                                    : isLastQuestion
                                        ? _finish
                                        : _submitAnswer,
                                icon: _saving || _finishing
                                    ? const SizedBox.square(
                                        dimension: 18,
                                        child: CircularProgressIndicator(
                                            strokeWidth: 2))
                                    : Icon(
                                        isLastQuestion
                                            ? Icons.check_rounded
                                            : Icons.arrow_forward_rounded,
                                        size: 19,
                                      ),
                                label: Text(
                                    context.tr(isLastQuestion
                                        ? 'live-camera-finish'
                                        : 'live-camera-submit-answer'),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis),
                                style: FilledButton.styleFrom(
                                  backgroundColor: scheme.primary,
                                  foregroundColor: Colors.white,
                                  disabledBackgroundColor:
                                      scheme.primary.withValues(alpha: .72),
                                  disabledForegroundColor: Colors.white70,
                                  minimumSize: const Size.fromHeight(58),
                                  padding:
                                      const EdgeInsets.symmetric(horizontal: 5),
                                ),
                              )),
                            ]),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
        ),
      ),
    );
  }

  // A scrolling camera layout keeps long questions and controls separate
  // when overlays would collide on small screens or at larger text sizes.
  Widget _buildAccessibleRoom(CameraController? camera,
      {required bool cameraReady}) {
    final scheme = Theme.of(context).colorScheme;
    final questionCount = _questions.length;
    final isLastQuestion = _questionIndex == questionCount - 1;
    const whiteText = TextStyle(color: Colors.white, height: 1.4);
    return SafeArea(
        child: ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          IconButton(
              tooltip: context.tr('common-close'),
              onPressed: _finishing || _leaving ? null : _confirmExit,
              icon: const Icon(Icons.close_rounded, color: Colors.white)),
          Expanded(
              child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  child: Text(
                      context.tr(
                          widget.session.questionSet.mode == 'PRESENTATION'
                              ? 'practice-presentation-mode'
                              : 'practice-interview-mode'),
                      style: whiteText.copyWith(fontWeight: FontWeight.w800)))),
        ]),
        Wrap(spacing: 12, runSpacing: 8, children: [
          Text(
              context.tr('live-camera-question-progress',
                  {'current': _questionIndex + 1, 'total': questionCount}),
              style: whiteText),
          Text(_formatTime(_remainingSeconds), style: whiteText),
          Text(
              context.tr(cameraReady
                  ? 'live-camera-live'
                  : 'live-camera-camera-pending'),
              style: whiteText.copyWith(color: Colors.white70)),
        ]),
        const SizedBox(height: 12),
        LinearProgressIndicator(
            value: (_questionIndex + 1) / questionCount,
            color: Colors.white,
            backgroundColor: Colors.white24),
        const SizedBox(height: 16),
        ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: AspectRatio(
                aspectRatio: 4 / 3,
                child: cameraReady && camera != null
                    ? CameraPreview(camera)
                    : const ColoredBox(
                        color: Color(0xFF1E293B),
                        child: Center(
                            child: Icon(Icons.videocam_off_outlined,
                                color: Colors.white70, size: 36))))),
        const SizedBox(height: 12),
        _buildFocusIndicator(),
        const SizedBox(height: 16),
        Text(_question.category.toUpperCase(),
            style: whiteText.copyWith(color: Colors.white70)),
        const SizedBox(height: 6),
        SelectableText(_question.prompt,
            style: whiteText.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 16),
        if (_error != null) ...[
          Text(AppLocalizations.of(context).errorMessage(_error),
              style: whiteText.copyWith(color: scheme.errorContainer)),
          if (!cameraReady)
            TextButton.icon(
                onPressed: _prepareRoom,
                icon: const Icon(Icons.refresh_rounded),
                label: Text(context.tr('practice-device-retry'))),
          const SizedBox(height: 12),
        ],
        ValueListenableBuilder<TextEditingValue>(
            valueListenable: _transcriptController,
            builder: (context, value, _) => Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(12)),
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(context.tr('live-camera-transcript-title'),
                            style: whiteText.copyWith(
                                fontWeight: FontWeight.w700)),
                        const SizedBox(height: 8),
                        Text(
                            value.text.trim().isEmpty
                                ? context.tr('live-camera-transcript-tap-mic')
                                : value.text.trim(),
                            style: whiteText),
                        const SizedBox(height: 12),
                        Wrap(spacing: 12, runSpacing: 6, children: [
                          Text(
                              context.tr('live-camera-filler-count', {
                                'count': _coaching?.speechMetrics.transcript
                                            .trim()
                                            .isNotEmpty ==
                                        true
                                    ? _coaching!.speechMetrics.fillerCount
                                    : '—'
                              }),
                              style: whiteText.copyWith(color: Colors.white70)),
                          Text(
                              context.tr('live-camera-speech-rate', {
                                'rate': _coaching?.speechMetrics.speakingRateWpm
                                        ?.round() ??
                                    '—'
                              }),
                              style: whiteText.copyWith(color: Colors.white70)),
                        ]),
                      ]),
                )),
        const SizedBox(height: 16),
        FilledButton.icon(
            onPressed: !_speechReady || _saving || _remainingSeconds == 0
                ? null
                : () => _isListening ? _stopListening() : _startListening(),
            icon: Icon(_isListening ? Icons.stop_rounded : Icons.mic_rounded),
            label: Text(
                context.tr(_isListening
                    ? 'live-camera-stop-speaking'
                    : 'live-camera-tap-to-speak'),
                textAlign: TextAlign.center),
            style: FilledButton.styleFrom(
                backgroundColor: _isListening ? scheme.error : scheme.primary)),
        const SizedBox(height: 10),
        FilledButton.icon(
            onPressed: _saving || _finishing || _leaving
                ? null
                : isLastQuestion
                    ? _finish
                    : _submitAnswer,
            icon: _saving || _finishing
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Icon(isLastQuestion
                    ? Icons.check_rounded
                    : Icons.arrow_forward_rounded),
            label: Text(
                context.tr(isLastQuestion
                    ? 'live-camera-finish'
                    : 'live-camera-submit-answer'),
                textAlign: TextAlign.center)),
        if (!isLastQuestion) ...[
          const SizedBox(height: 10),
          OutlinedButton(
              onPressed: _saving || _finishing || _leaving ? null : _finish,
              style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white54)),
              child: Text(context.tr('live-camera-finish'),
                  textAlign: TextAlign.center)),
        ],
      ],
    ));
  }

  String _formatTime(int seconds) =>
      '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';

  Widget _buildCameraPreview(CameraController? camera,
      {required bool cameraReady}) {
    final scheme = Theme.of(context).colorScheme;
    return ClipRRect(
      borderRadius: BorderRadius.zero,
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (cameraReady && camera != null)
            FittedBox(
              fit: BoxFit.cover,
              clipBehavior: Clip.hardEdge,
              child: SizedBox(
                width: camera.value.previewSize?.height ?? 4,
                height: camera.value.previewSize?.width ?? 3,
                child: CameraPreview(camera),
              ),
            )
          else
            ColoredBox(
              color: scheme.inverseSurface,
              child: Center(
                child: Icon(
                  _preparingRoom
                      ? Icons.camera_front_outlined
                      : Icons.videocam_off_outlined,
                  color: Colors.white70,
                  size: 34,
                ),
              ),
            ),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Color(0xAA000000),
                  Colors.transparent,
                  Color(0x33000000),
                  Color(0xD9000000)
                ],
                stops: [0, .25, .50, 1],
              ),
            ),
          ),
          Positioned(
            top: MediaQuery.paddingOf(context).top + 70,
            left: 12,
            right: 12,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: .7),
                    borderRadius: BorderRadius.circular(15),
                    border: Border.all(color: Colors.white24),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_question.category.toUpperCase(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              color: Color(0xFFB9CDFF),
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              letterSpacing: .5)),
                      const SizedBox(height: 4),
                      Text(_question.prompt,
                          maxLines: 4,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 14,
                              height: 1.3,
                              fontWeight: FontWeight.w700)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Positioned(
            left: 12,
            right: 12,
            bottom: MediaQuery.paddingOf(context).bottom + 78,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_error != null)
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(9),
                    margin: const EdgeInsets.only(bottom: 8),
                    decoration: BoxDecoration(
                      color: scheme.errorContainer,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(children: [
                      Expanded(
                          child: Text(
                              AppLocalizations.of(context).errorMessage(_error),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                  color: scheme.onErrorContainer,
                                  fontSize: 11))),
                      if (!cameraReady)
                        IconButton(
                          tooltip: context.tr('practice-device-retry'),
                          onPressed: _prepareRoom,
                          icon: const Icon(Icons.refresh_rounded, size: 18),
                        ),
                    ]),
                  ),
                if (cameraReady) _buildFocusIndicator(),
                const SizedBox(height: 8),
                Container(
                  width: double.infinity,
                  constraints:
                      const BoxConstraints(minHeight: 90, maxHeight: 140),
                  padding: const EdgeInsets.all(11),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: .78),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.white24),
                  ),
                  child: ValueListenableBuilder<TextEditingValue>(
                    valueListenable: _transcriptController,
                    builder: (context, value, _) {
                      final metrics = _coaching?.speechMetrics;
                      final hasTranscript =
                          metrics?.transcript.trim().isNotEmpty ?? false;
                      final fillerCount =
                          hasTranscript ? '${metrics!.fillerCount}' : '—';
                      final rate = metrics?.speakingRateWpm?.round();
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Row(children: [
                            const Icon(Icons.graphic_eq_rounded,
                                size: 15, color: Colors.white),
                            const SizedBox(width: 5),
                            Expanded(
                                child: Text(
                                    context.tr('live-camera-transcript-title'),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 11,
                                        fontWeight: FontWeight.w800))),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  context.tr('live-camera-filler-count', {
                                    'count': fillerCount,
                                  }),
                                  maxLines: 1,
                                  style: const TextStyle(
                                      color: Color(0xFFD8E5FF),
                                      fontSize: 9,
                                      fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(width: 6),
                                Text(
                                  context.tr('live-camera-speech-rate', {
                                    'rate': rate?.toString() ?? '—',
                                  }),
                                  maxLines: 1,
                                  style: const TextStyle(
                                      color: Color(0xFFD8E5FF),
                                      fontSize: 9,
                                      fontWeight: FontWeight.w700),
                                ),
                                if (_isListening) ...[
                                  const SizedBox(width: 4),
                                  Tooltip(
                                    message:
                                        context.tr('live-camera-listening'),
                                    child: const Icon(Icons.mic_rounded,
                                        size: 13, color: Color(0xFF82E7B6)),
                                  ),
                                ] else if (_answerSaved) ...[
                                  const SizedBox(width: 5),
                                  const Icon(Icons.check_circle_rounded,
                                      size: 14, color: Color(0xFF82E7B6)),
                                ],
                              ],
                            ),
                          ]),
                          const SizedBox(height: 6),
                          Text(
                            value.text.trim().isEmpty
                                ? context.tr('live-camera-transcript-tap-mic')
                                : value.text.trim(),
                            maxLines: 5,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: value.text.trim().isEmpty
                                  ? Colors.white70
                                  : Colors.white,
                              fontSize: 12,
                              height: 1.3,
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFocusIndicator() {
    final label = context.tr(switch (_liveFocusCue) {
      RealtimeFocusCue.unavailable => 'live-camera-focus-unavailable',
      RealtimeFocusCue.cameraFacing => 'live-camera-focus-good',
      RealtimeFocusCue.turnedAway => 'live-camera-focus-away',
      RealtimeFocusCue.postureUnsteady => 'live-camera-focus-posture',
    });
    final icon = switch (_liveFocusCue) {
      RealtimeFocusCue.unavailable => Icons.face_retouching_off_rounded,
      RealtimeFocusCue.cameraFacing => Icons.center_focus_strong_rounded,
      RealtimeFocusCue.turnedAway => Icons.visibility_off_outlined,
      RealtimeFocusCue.postureUnsteady => Icons.accessibility_new_rounded,
    };

    final expression =
        context.tr(liveExpressionLabelKey(_liveExpression.expression));
    final expressionLabel =
        '${context.tr('live-camera-expression-prefix')} $expression';
    return Semantics(
      liveRegion: true,
      label: '$label. $expressionLabel',
      child: Align(
        alignment: Alignment.centerLeft,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5),
          decoration: BoxDecoration(
            color: Colors.black.withValues(alpha: .72),
            borderRadius: BorderRadius.circular(9),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(mainAxisSize: MainAxisSize.min, children: [
                Icon(icon, size: 12, color: Colors.white),
                const SizedBox(width: 5),
                Flexible(
                    fit: FlexFit.loose,
                    child: Text(label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.w700))),
              ]),
              const SizedBox(height: 3),
              Row(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.sentiment_satisfied_alt_rounded,
                    size: 12, color: Colors.white),
                const SizedBox(width: 5),
                Flexible(
                    fit: FlexFit.loose,
                    child: Text(expressionLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.w700))),
              ]),
            ],
          ),
        ),
      ),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    final focusCues = _coachingFocusCues?.cancel();
    if (focusCues != null) unawaited(_ignoreCleanupFailure(focusCues));
    final expressions = _coachingExpressions?.cancel();
    if (expressions != null) unawaited(_ignoreCleanupFailure(expressions));
    unawaited(_speech.cancel().then<void>((_) {}).catchError((Object error) {
      debugPrint('Could not cancel speech recognition: $error');
    }));
    _transcriptController.dispose();
    unawaited(_releaseCameraResources());
    super.dispose();
  }

  Future<void> _releaseCameraResources() async {
    final coaching = _coaching;
    if (coaching != null) {
      await _ignoreCleanupFailure(coaching.dispose());
    }
    final camera = _camera;
    if (camera != null) await _ignoreCleanupFailure(camera.dispose());
  }

  Future<void> _ignoreCleanupFailure(Future<void> operation) async {
    try {
      await operation;
    } catch (exception) {
      debugPrint('Could not release a practice-room resource: $exception');
    }
  }
}
