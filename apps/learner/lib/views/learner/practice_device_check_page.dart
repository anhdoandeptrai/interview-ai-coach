import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';
import 'package:speech_to_text/speech_recognition_result.dart';
import 'package:speech_to_text/speech_to_text.dart';

import '../../core/i18n/app_localizations.dart';

enum PracticeDeviceCheckResult { ready, backToSetup }

class PracticeDeviceCheckPage extends StatefulWidget {
  const PracticeDeviceCheckPage({super.key});

  @override
  State<PracticeDeviceCheckPage> createState() =>
      _PracticeDeviceCheckPageState();
}

class _PracticeDeviceCheckPageState extends State<PracticeDeviceCheckPage> {
  CameraController? _camera;
  final SpeechToText _speech = SpeechToText();
  bool _checking = true;
  bool _cameraReady = false;
  bool _microphoneChecking = false;
  bool _microphoneChecked = false;
  bool _microphoneReady = false;
  String? _cameraError;
  String? _microphoneError;
  String _microphoneTranscript = '';
  int _checkGeneration = 0;

  @override
  void initState() {
    super.initState();
    unawaited(_checkDevices());
  }

  Future<void> _checkDevices() async {
    final generation = ++_checkGeneration;
    final oldCamera = _camera;
    _camera = null;
    if (oldCamera != null) await _ignoreFailure(oldCamera.dispose());
    if (!mounted) return;
    setState(() {
      _checking = true;
      _cameraReady = false;
      _cameraError = null;
    });
    await _checkCamera(generation);
    if (mounted && generation == _checkGeneration) {
      setState(() => _checking = false);
    }
  }

  Future<void> _checkCamera(int generation) async {
    CameraController? controller;
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) throw StateError('No camera found');
      final front = cameras.where(
        (camera) => camera.lensDirection == CameraLensDirection.front,
      );
      final description = front.isNotEmpty ? front.first : cameras.first;
      controller = CameraController(
        description,
        ResolutionPreset.medium,
        enableAudio: false,
        imageFormatGroup: defaultTargetPlatform == TargetPlatform.iOS
            ? ImageFormatGroup.bgra8888
            : ImageFormatGroup.yuv420,
      );
      await controller.initialize();
      if (!mounted || generation != _checkGeneration) {
        await _ignoreFailure(controller.dispose());
        return;
      }
      setState(() {
        _camera = controller;
        _cameraReady = true;
      });
    } catch (_) {
      if (controller != null) await _ignoreFailure(controller.dispose());
      if (mounted && generation == _checkGeneration) {
        setState(() {
          _cameraReady = false;
          _cameraError = context.tr('practice-device-error-camera');
        });
      }
    }
  }

  Future<void> _checkMicrophone() async {
    if (_microphoneChecking) return;
    setState(() {
      _microphoneChecking = true;
      _microphoneChecked = false;
      _microphoneReady = false;
      _microphoneError = null;
      _microphoneTranscript = '';
    });
    var listeningStarted = false;
    String? recognitionError;
    try {
      final available = await _speech.initialize(
        onError: (error) => recognitionError = error.errorMsg,
        onStatus: (status) {
          if (status == 'listening') listeningStarted = true;
        },
      );
      if (!available) {
        throw StateError(recognitionError ?? 'Speech recognition unavailable');
      }
      await _speech.listen(
        listenOptions: SpeechListenOptions(
          listenMode: ListenMode.dictation,
          partialResults: true,
          listenFor: Duration(seconds: 2),
          pauseFor: Duration(seconds: 2),
        ),
        onResult: _onMicrophoneResult,
      );
      await Future<void>.delayed(const Duration(milliseconds: 300));
      listeningStarted = listeningStarted || _speech.isListening;
      await Future<void>.delayed(const Duration(seconds: 2));
      await _speech.stop();
      if (!listeningStarted && _microphoneTranscript.isEmpty) {
        throw StateError(
            recognitionError ?? 'Speech recognition did not start');
      }
      if (mounted) setState(() => _microphoneReady = true);
    } catch (_) {
      try {
        await _speech.cancel();
      } catch (_) {}
      if (mounted) {
        setState(() {
          _microphoneReady = false;
          _microphoneError = context.tr('practice-device-error-microphone');
        });
      }
    } finally {
      if (mounted) {
        setState(() {
          _microphoneChecked = true;
          _microphoneChecking = false;
        });
      }
    }
  }

  void _onMicrophoneResult(SpeechRecognitionResult result) {
    if (!mounted) return;
    setState(() => _microphoneTranscript = result.recognizedWords.trim());
  }

  String _deviceStatusLabel(
    BuildContext context,
    String deviceKey,
    String statusKey,
  ) =>
      '${context.tr(deviceKey)} · ${context.tr(statusKey)}';

  Future<void> _continue() async {
    final camera = _camera;
    _camera = null;
    if (mounted) setState(() {});
    if (camera != null) await _ignoreFailure(camera.dispose());
    if (mounted) {
      Navigator.of(context).pop(PracticeDeviceCheckResult.ready);
    }
  }

  Future<void> _ignoreFailure(Future<void> operation) async {
    try {
      await operation;
    } catch (_) {}
  }

  @override
  void dispose() {
    final camera = _camera;
    if (camera != null) unawaited(_ignoreFailure(camera.dispose()));
    unawaited(_stopSpeechCheck());
    super.dispose();
  }

  Future<void> _stopSpeechCheck() async {
    try {
      await _speech.cancel();
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: context.tr('practice-device-back-to-setup'),
          onPressed: () =>
              Navigator.of(context).pop(PracticeDeviceCheckResult.backToSetup),
          icon: const Icon(Icons.arrow_back_rounded),
        ),
        title: Text(context.tr('practice-device-check-title')),
      ),
      bottomNavigationBar: ColoredBox(
        color: scheme.surface,
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 10, 20, 10),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: FilledButton.icon(
                onPressed: _checking ? null : _continue,
                icon: const Icon(Icons.arrow_forward_rounded),
                label: Text(context.tr(_cameraReady
                    ? 'practice-device-continue'
                    : 'practice-device-text-only')),
              ),
            ),
          ),
        ),
      ),
      body: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 8, 18, 8),
          child: ListView(
            children: [
              AppFlowSteps(
                labels: [
                  context.tr('practice-flow-step-document'),
                  context.tr('practice-flow-step-settings'),
                  context.tr('practice-flow-step-practice'),
                ],
                currentStep: 2,
              ),
              const SizedBox(height: 8),
              AspectRatio(
                aspectRatio: 4 / 3,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: SizedBox.expand(
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        if (_camera?.value.isInitialized == true)
                          FittedBox(
                            fit: BoxFit.cover,
                            clipBehavior: Clip.hardEdge,
                            child: SizedBox(
                              width: _camera!.value.previewSize?.height ?? 3,
                              height: _camera!.value.previewSize?.width ?? 4,
                              child: CameraPreview(_camera!),
                            ),
                          )
                        else
                          ColoredBox(
                            color: scheme.inverseSurface,
                            child: Center(
                              child: _checking
                                  ? const CircularProgressIndicator()
                                  : Icon(Icons.videocam_off_outlined,
                                      size: 42, color: scheme.onInverseSurface),
                            ),
                          ),
                        Positioned(
                          left: 10,
                          top: 10,
                          right: 10,
                          child: Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              _StatusPill(
                                ready: _cameraReady,
                                checking: _checking,
                                label: _deviceStatusLabel(
                                  context,
                                  'practice-device-camera',
                                  _checking
                                      ? 'practice-device-working'
                                      : _cameraReady
                                          ? 'practice-device-ready'
                                          : 'practice-device-unavailable',
                                ),
                              ),
                              _StatusPill(
                                ready: _microphoneReady,
                                checking: _microphoneChecking,
                                label: _deviceStatusLabel(
                                  context,
                                  'practice-device-microphone',
                                  _microphoneChecking
                                      ? 'practice-device-working'
                                      : _microphoneReady
                                          ? 'practice-device-ready'
                                          : _microphoneChecked
                                              ? 'practice-device-unavailable'
                                              : 'practice-device-not-checked',
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (_cameraReady)
                          Positioned(
                            left: 12,
                            right: 12,
                            bottom: 10,
                            child: Text(
                              context.tr('practice-device-camera-note'),
                              textAlign: TextAlign.center,
                              style: Theme.of(context)
                                  .textTheme
                                  .labelSmall
                                  ?.copyWith(
                                color: Colors.white,
                                fontWeight: FontWeight.w600,
                                shadows: const [
                                  Shadow(color: Colors.black54, blurRadius: 8),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 4),
              if (_cameraError != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text(
                    _cameraError!,
                    textAlign: TextAlign.center,
                    style: Theme.of(context)
                        .textTheme
                        .labelSmall
                        ?.copyWith(color: scheme.error),
                  ),
                ),
              ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 48),
                child: OutlinedButton.icon(
                  onPressed: _microphoneChecking ? null : _checkMicrophone,
                  icon: Icon(
                    _microphoneReady
                        ? Icons.check_rounded
                        : Icons.mic_none_rounded,
                    size: 18,
                  ),
                  label: Text(context.tr('practice-device-test-microphone')),
                ),
              ),
              if (_microphoneError != null)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    _microphoneError!,
                    textAlign: TextAlign.center,
                    style: Theme.of(context)
                        .textTheme
                        .labelSmall
                        ?.copyWith(color: scheme.error),
                  ),
                ),
              if (_microphoneTranscript.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                      '${context.tr('practice-device-sample-hint')} “$_microphoneTranscript”',
                      style: Theme.of(context)
                          .textTheme
                          .bodySmall
                          ?.copyWith(color: scheme.onSurfaceVariant)),
                ),
              if (!_checking && !_cameraReady) ...[
                const SizedBox(height: 4),
                TextButton.icon(
                  onPressed: _checkDevices,
                  icon: const Icon(Icons.refresh_rounded),
                  label: Text(context.tr('practice-device-retry')),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({
    required this.ready,
    required this.checking,
    required this.label,
  });

  final bool ready;
  final bool checking;
  final String label;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: .58),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (checking)
                const SizedBox.square(
                  dimension: 12,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              else
                Icon(
                  ready ? Icons.check_circle_rounded : Icons.error_outline,
                  size: 14,
                  color: ready ? const Color(0xFF8AE0B3) : Colors.white,
                ),
              const SizedBox(width: 6),
              Flexible(
                  child: Text(
                label,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              )),
            ],
          ),
        ),
      );
}
