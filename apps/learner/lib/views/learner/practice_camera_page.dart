import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:speech_to_text/speech_recognition_result.dart';
import 'package:speech_to_text/speech_to_text.dart';

import '../../core/api/api_client.dart';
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
    super.key,
  });

  final PracticeSession session;
  final Future<void> Function(Question question, String response) onSaveAnswer;
  final Future<void> Function(RealtimeCoachingSummary summary)
      onSubmitCoachingSummary;

  /// Returns true once the session itself is complete. Evaluation may still be
  /// queued or failed and is handled from the result page.
  final Future<bool> Function() onCompletePractice;

  @override
  State<PracticeCameraPage> createState() => _PracticeCameraPageState();
}

class _PracticeCameraPageState extends State<PracticeCameraPage>
    with WidgetsBindingObserver {
  final SpeechToText _speech = SpeechToText();
  final TextEditingController _transcriptController = TextEditingController();
  CameraController? _camera;
  RealtimeCoachingEngine? _coaching;
  StreamSubscription<String>? _coachingFeedback;
  StreamSubscription<FacialExpressionPrediction>? _coachingExpressions;
  Timer? _timer;
  late int _remainingSeconds;
  late int _questionIndex;
  String? _error;
  String? _localeId;
  bool _speechReady = false;
  bool _isListening = false;
  bool _saving = false;
  bool _finishing = false;
  bool _answerSaved = false;
  bool _savedDuringRoom = false;
  bool _preparingRoom = false;
  bool _cameraPaused = false;
  bool _leaving = false;
  String? _liveFeedback;
  FacialExpressionPrediction? _liveExpression;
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
      if (_speechReady && !_isListening && _remainingSeconds > 0) {
        await _startListening();
      }
    } catch (exception) {
      if (mounted) {
        setState(() =>
            _error = 'Không thể tiếp tục coaching realtime. Hãy thử lại.');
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
          _coachingFeedback = _coaching!.feedback.listen((message) {
            if (mounted) setState(() => _liveFeedback = message);
          });
          _coachingExpressions = _coaching!.expressions.listen((prediction) {
            if (!mounted) return;
            final previous = _liveExpression;
            if (previous?.expression == prediction.expression &&
                previous?.isConfident == prediction.isConfident) {
              return;
            }
            setState(() => _liveExpression = prediction);
          });
          await _coaching!.start();
        } else {
          setState(() => _error =
              'Không tìm thấy camera. Hãy kiểm tra quyền camera rồi thử lại.');
        }
      } on CameraException catch (exception) {
        try {
          await preparingCamera?.dispose();
        } catch (_) {}
        if (mounted) {
          final denied = exception.code.toLowerCase().contains('denied') ||
              exception.code.toLowerCase().contains('access');
          setState(() => _error = denied
              ? 'Chưa có quyền camera nên không thể nhận diện nét mặt. Bạn có thể cấp quyền hoặc tiếp tục luyện bằng văn bản.'
              : 'Không thể khởi động camera realtime. Bạn có thể tiếp tục luyện bằng văn bản hoặc thử mở lại phòng.');
        }
      } catch (_) {
        try {
          await preparingCamera?.dispose();
        } catch (_) {}
        if (mounted) {
          setState(() => _error =
              'Không thể mở camera. Bạn vẫn có thể tiếp tục luyện tập bằng văn bản.');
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
          await _startListening();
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
    } catch (exception) {
      if (mounted) {
        setState(() {
          _isListening = false;
          _error = 'Không thể bật nhận dạng giọng nói: $exception';
        });
      }
    }
  }

  void _onSpeechResult(SpeechRecognitionResult result) {
    if (!mounted) return;
    final transcript = result.recognizedWords;
    _transcriptController.value = TextEditingValue(
      text: transcript,
      selection: TextSelection.collapsed(offset: transcript.length),
    );
    _coaching?.recordTranscript(result.recognizedWords);
  }

  Future<void> _stopListening() async {
    if (!_isListening) return;
    try {
      await _speech.stop();
    } catch (exception) {
      if (mounted) {
        setState(
            () => _error = 'Không thể dừng nhận dạng giọng nói: $exception');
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
        _transcriptController.clear();
        _coaching?.beginResponse();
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
              modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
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
            _leaving = false;
            _error = exception.toString();
          });
        }
        return;
      }
    }
    try {
      await _coaching?.stop();
    } catch (_) {}
    if (mounted) Navigator.of(context).pop();
  }

  Future<void> _toggleCamera() async {
    final camera = _camera;
    if (camera == null || !camera.value.isInitialized) return;
    try {
      if (_cameraPaused) {
        await camera.resumePreview();
      } else {
        await camera.pausePreview();
      }
      if (mounted) setState(() => _cameraPaused = !_cameraPaused);
    } catch (exception) {
      if (mounted) {
        setState(() => _error = 'Không thể đổi trạng thái camera: $exception');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final progress = (_questionIndex + 1) / _questions.length;
    final presentation = widget.session.questionSet.mode == 'PRESENTATION';
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) unawaited(_confirmExit());
      },
      child: Scaffold(
        backgroundColor: scheme.surface,
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  height: 44,
                  child: Row(children: [
                    IconButton(
                      tooltip: context.tr('common-close'),
                      onPressed: _finishing || _leaving ? null : _confirmExit,
                      icon: const Icon(Icons.close_rounded),
                    ),
                    Expanded(
                      child: Text(
                        context.tr(presentation
                            ? 'practice-presentation-mode'
                            : 'practice-interview-mode'),
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context)
                            .textTheme
                            .titleSmall
                            ?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ),
                    TextButton(
                      onPressed:
                          _finishing || _saving || _leaving ? null : _finish,
                      child: Text(context.tr('live-camera-finish')),
                    ),
                  ]),
                ),
                Row(
                  children: [
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: LinearProgressIndicator(
                          value: progress,
                          minHeight: 6,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '${_questionIndex + 1}/${_questions.length}',
                      style: Theme.of(context).textTheme.labelMedium?.copyWith(
                            color: scheme.onSurfaceVariant,
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(width: 8),
                    Icon(Icons.timer_outlined, size: 16, color: scheme.primary),
                    const SizedBox(width: 3),
                    Text(
                      _formatTime(_remainingSeconds),
                      style: Theme.of(context)
                          .textTheme
                          .labelMedium
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SizedBox(
                  height: 158,
                  child: Row(
                    children: [
                      Expanded(
                        child: Card.outlined(
                          margin: EdgeInsets.zero,
                          child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  context.tr('live-camera-title'),
                                  style: Theme.of(context)
                                      .textTheme
                                      .labelMedium
                                      ?.copyWith(
                                        color: scheme.primary,
                                        fontWeight: FontWeight.w800,
                                      ),
                                ),
                                const SizedBox(height: 5),
                                Expanded(
                                  child: SingleChildScrollView(
                                    child: Text(
                                      _question.prompt,
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodyMedium
                                          ?.copyWith(
                                            color: scheme.onSurface,
                                            fontWeight: FontWeight.w700,
                                            height: 1.25,
                                          ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      SizedBox(
                        width: 142,
                        height: 158,
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(16),
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              _camera?.value.isInitialized == true
                                  ? FittedBox(
                                      fit: BoxFit.cover,
                                      clipBehavior: Clip.hardEdge,
                                      child: SizedBox(
                                        width: _camera!
                                                .value.previewSize?.height ??
                                            4,
                                        height:
                                            _camera!.value.previewSize?.width ??
                                                3,
                                        child: CameraPreview(_camera!),
                                      ),
                                    )
                                  : ColoredBox(
                                      color: scheme.inverseSurface,
                                      child: Center(
                                        child: Icon(
                                          Icons.videocam_outlined,
                                          size: 34,
                                          color: scheme.onInverseSurface,
                                        ),
                                      ),
                                    ),
                              Positioned(
                                left: 6,
                                top: 6,
                                child: DecoratedBox(
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: .48),
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 7, vertical: 3),
                                    child: Text(
                                      _camera?.value.isInitialized == true
                                          ? 'LIVE'
                                          : 'CAM',
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 9,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              if (_camera?.value.isInitialized == true &&
                                  !_cameraPaused)
                                Positioned(
                                  left: 6,
                                  right: 6,
                                  bottom: 6,
                                  child: _buildExpressionIndicator(),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                if (_liveFeedback != null)
                  Semantics(
                    liveRegion: true,
                    label: _liveFeedback,
                    child: Row(
                      children: [
                        Icon(Icons.auto_awesome_rounded,
                            size: 16, color: scheme.primary),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            _liveFeedback!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style:
                                Theme.of(context).textTheme.bodySmall?.copyWith(
                                      color: scheme.primary,
                                      fontWeight: FontWeight.w600,
                                    ),
                          ),
                        ),
                      ],
                    ),
                  )
                else
                  Row(
                    children: [
                      Icon(Icons.lock_outline_rounded,
                          size: 15, color: scheme.onSurfaceVariant),
                      const SizedBox(width: 5),
                      Expanded(
                        child: Text(
                          context.tr('live-camera-local-analysis-note'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style:
                              Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: scheme.onSurfaceVariant,
                                  ),
                        ),
                      ),
                    ],
                  ),
                if (_error != null) ...[
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Icon(Icons.info_outline_rounded,
                          size: 15, color: scheme.error),
                      const SizedBox(width: 5),
                      Expanded(
                        child: Text(
                          _error!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context)
                              .textTheme
                              .bodySmall
                              ?.copyWith(color: scheme.error),
                        ),
                      ),
                      if (_camera == null)
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          tooltip: 'Thử lại camera',
                          onPressed: _prepareRoom,
                          icon: const Icon(Icons.refresh_rounded, size: 18),
                        ),
                    ],
                  ),
                ],
                const SizedBox(height: 6),
                Expanded(
                  child: Card.outlined(
                    margin: EdgeInsets.zero,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(12, 8, 12, 6),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(Icons.graphic_eq_rounded,
                                  size: 18, color: scheme.primary),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  context.tr('live-camera-transcript-title'),
                                  style: Theme.of(context)
                                      .textTheme
                                      .labelLarge
                                      ?.copyWith(fontWeight: FontWeight.w800),
                                ),
                              ),
                              Text(
                                _answerSaved
                                    ? context.tr('live-camera-answer-saved')
                                    : _isListening
                                        ? 'Đang nghe'
                                        : '',
                                style: Theme.of(context)
                                    .textTheme
                                    .labelSmall
                                    ?.copyWith(color: scheme.primary),
                              ),
                            ],
                          ),
                          Expanded(
                            child: TextField(
                              controller: _transcriptController,
                              expands: true,
                              minLines: null,
                              maxLines: null,
                              keyboardType: TextInputType.multiline,
                              textCapitalization: TextCapitalization.sentences,
                              autocorrect: false,
                              enableSuggestions: false,
                              decoration: InputDecoration(
                                border: InputBorder.none,
                                hintText:
                                    context.tr('live-camera-transcript-hint'),
                                isCollapsed: true,
                                contentPadding: const EdgeInsets.only(top: 8),
                              ),
                              style: Theme.of(context)
                                  .textTheme
                                  .bodyMedium
                                  ?.copyWith(height: 1.35),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    _CircleControl(
                      icon: _cameraPaused
                          ? Icons.videocam_off_outlined
                          : Icons.videocam_outlined,
                      onTap: () => _toggleCamera(),
                      tooltip: context.tr(_cameraPaused
                          ? 'live-camera-camera-off'
                          : 'live-camera-camera-on'),
                    ),
                    const SizedBox(width: 8),
                    IconButton.filled(
                      tooltip: context.tr(_isListening
                          ? 'live-camera-stop-speaking'
                          : 'live-camera-start-speaking'),
                      onPressed: !_speechReady || _saving
                          ? null
                          : () => _isListening
                              ? _stopListening()
                              : _startListening(),
                      icon: Icon(_isListening
                          ? Icons.stop_rounded
                          : Icons.mic_rounded),
                      style: IconButton.styleFrom(
                        minimumSize: const Size(48, 48),
                        backgroundColor:
                            _isListening ? scheme.error : scheme.primary,
                        foregroundColor: scheme.onPrimary,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: _saving || _finishing || _leaving
                            ? null
                            : _submitAnswer,
                        icon: _saving
                            ? const SizedBox.square(
                                dimension: 18,
                                child:
                                    CircularProgressIndicator(strokeWidth: 2))
                            : const Icon(Icons.arrow_forward_rounded),
                        label: Text(context.tr(presentation
                            ? 'live-camera-submit-answer'
                            : (_questionIndex == _questions.length - 1
                                ? 'live-camera-save-answer'
                                : 'live-camera-submit-answer'))),
                        style: FilledButton.styleFrom(
                            minimumSize: const Size(0, 48)),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _formatTime(int seconds) =>
      '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';

  Widget _buildExpressionIndicator() {
    final prediction = _liveExpression;
    final expression = prediction?.expression;
    final label = expression == null
        ? context.tr(prediction == null
            ? 'live-camera-expression-pending'
            : 'expression-uncertain')
        : context.tr('expression-${expression.name}');
    final confidence = prediction?.isConfident == true
        ? '${(prediction!.confidence * 100).round()}%'
        : null;
    final semanticsLabel = confidence == null
        ? '${context.tr('live-camera-expression-signal')}: $label'
        : '${context.tr('live-camera-expression-signal')}: $label, $confidence';

    return Semantics(
      liveRegion: true,
      label: semanticsLabel,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: .72),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.face_retouching_natural_rounded,
                size: 14, color: Colors.white),
            const SizedBox(width: 4),
            Expanded(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            if (confidence != null) ...[
              const SizedBox(width: 4),
              Text(
                confidence,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 9,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    final feedback = _coachingFeedback?.cancel();
    if (feedback != null) unawaited(_ignoreCleanupFailure(feedback));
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
