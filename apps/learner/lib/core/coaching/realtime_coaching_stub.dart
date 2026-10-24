import 'dart:async';

import 'facial_expression.dart';
import 'realtime_coaching_types.dart';

RealtimeCoachingEngine createRealtimeCoachingEngine({
  required dynamic camera,
  required dynamic cameraDescription,
}) =>
    _StubRealtimeCoachingEngine();

class _StubRealtimeCoachingEngine implements RealtimeCoachingEngine {
  final CoachingEventBuffer _events = CoachingEventBuffer();
  final StreamController<RealtimeFocusCue> _focusCues =
      StreamController<RealtimeFocusCue>.broadcast();
  final StreamController<FacialExpressionPrediction> _expressions =
      StreamController<FacialExpressionPrediction>.broadcast();
  bool _running = false;
  bool _disposed = false;
  String _transcript = '';

  @override
  Stream<String> get feedback => _events.feedback;

  @override
  Stream<RealtimeFocusCue> get focusCues => _focusCues.stream;

  @override
  Stream<FacialExpressionPrediction> get expressions => _expressions.stream;

  @override
  bool get isRunning => _running;

  @override
  Future<void> start() async {
    if (_disposed) return;
    _running = true;
    _focusCues.add(RealtimeFocusCue.unavailable);
    _expressions.add(FacialExpressionPrediction.uncertain);
    _events.add('Phân tích realtime camera đang khả dụng trên thiết bị này.');
  }

  @override
  Future<void> stop() async => _running = false;

  @override
  void recordTranscript(String transcript) => _transcript = transcript;

  @override
  void beginResponse() => _transcript = '';

  @override
  RealtimeCoachingSummary summary({required int durationMs}) =>
      RealtimeCoachingSummary(
        featureSetVersion: 'realtime-coaching.v2',
        modelVersion: 'on-device-coaching.v2-gaze-posture-v1',
        durationMs: durationMs < 1000 ? 1000 : durationMs,
        framesAnalyzed: 0,
        confidence: 0,
        voice: _transcript.trim().isEmpty ? null : const {},
        nonVerbal: null,
      );

  @override
  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    if (!_focusCues.isClosed) await _focusCues.close();
    if (!_expressions.isClosed) await _expressions.close();
    await _events.dispose();
  }
}
