import 'dart:async';

import 'package:camera/camera.dart';

import 'facial_expression.dart';

class RealtimeCoachingSummary {
  const RealtimeCoachingSummary({
    required this.featureSetVersion,
    required this.modelVersion,
    required this.durationMs,
    required this.framesAnalyzed,
    required this.confidence,
    this.voice,
    this.nonVerbal,
    this.facialExpressions,
  });

  final String featureSetVersion;
  final String modelVersion;
  final int durationMs;
  final int framesAnalyzed;
  final double confidence;
  final Map<String, double?>? voice;
  final Map<String, double?>? nonVerbal;
  final FacialExpressionSummary? facialExpressions;

  Map<String, dynamic> toJson() => {
        'featureSetVersion': featureSetVersion,
        'modelVersion': modelVersion,
        'durationMs': durationMs,
        'framesAnalyzed': framesAnalyzed,
        'confidence': confidence,
        'voice': voice,
        'nonVerbal': nonVerbal,
        'facialExpressions': facialExpressions?.toJson(),
      };
}

/// Normalized, observable face signals. These are deliberately not emotion
/// labels in this class: the server gets pose, eye-contact approximation and
/// an aggregate seven-class distribution after practice to derive expression
/// variation for delivery scoring.
class RealtimeFaceMetrics {
  const RealtimeFaceMetrics({
    required this.yaw,
    required this.pitch,
    required this.expression,
    this.faceRegion,
  });

  final double yaw;
  final double pitch;
  final double expression;
  final FaceRegion? faceRegion;
}

abstract interface class RealtimeFaceAnalyzer {
  Future<RealtimeFaceMetrics?> analyze(CameraImage image);
  Future<void> dispose();
}

class RealtimeSpeechMetrics {
  const RealtimeSpeechMetrics({
    required this.transcript,
    required this.words,
    required this.pauseCount,
    required this.activeSpeechMs,
    required this.pauseDurationMs,
    required this.startedAt,
    required this.lastSpeechAt,
  });

  final String transcript;
  final int words;
  final int pauseCount;
  final int activeSpeechMs;
  final int pauseDurationMs;
  final DateTime? startedAt;
  final DateTime? lastSpeechAt;

  double? get pauseRatio {
    final total = activeSpeechMs + pauseDurationMs;
    return total == 0 ? null : pauseDurationMs / total;
  }
}

abstract interface class RealtimeSpeechAnalyzer {
  void recordTranscript(String transcript, {DateTime? at});
  void beginResponse();
  RealtimeSpeechMetrics snapshot();
}

class DefaultRealtimeSpeechAnalyzer implements RealtimeSpeechAnalyzer {
  static const _pauseThresholdMs = 1200;
  static const _maxGapMs = 30000;

  final List<String> _completedTranscripts = [];
  String _currentTranscript = '';
  DateTime? _startedAt;
  DateTime? _lastSpeechAt;
  int _completedWords = 0;
  int _currentWords = 0;
  int _pauseCount = 0;
  int _activeSpeechMs = 0;
  int _pauseDurationMs = 0;

  int _wordCount(String value) => value
      .trim()
      .split(RegExp(r'\s+'))
      .where((word) => word.isNotEmpty)
      .length;

  @override
  void beginResponse() {
    if (_currentTranscript.trim().isNotEmpty) {
      _completedTranscripts.add(_currentTranscript.trim());
      _completedWords += _currentWords;
    }
    _currentTranscript = '';
    _currentWords = 0;
    // The gap between prompts is not a speaking pause.
    _lastSpeechAt = null;
  }

  @override
  void recordTranscript(String transcript, {DateTime? at}) {
    final normalized = transcript.trim();
    if (normalized.isEmpty) return;
    final now = at ?? DateTime.now();

    final words = _wordCount(normalized);
    final addedWords = words > _currentWords ? words - _currentWords : 0;
    if (addedWords > 0) {
      if (_lastSpeechAt == null) {
        _startedAt ??= now;
      } else {
        final gapMs = now
            .difference(_lastSpeechAt!)
            .inMilliseconds
            .clamp(0, _maxGapMs)
            .toInt();
        _activeSpeechMs += gapMs.clamp(0, _pauseThresholdMs).toInt();
        if (gapMs > _pauseThresholdMs) {
          _pauseCount += 1;
          _pauseDurationMs += gapMs - _pauseThresholdMs;
        }
      }
      _lastSpeechAt = now;
    }
    _currentWords = words;
    _currentTranscript = normalized;
  }

  @override
  RealtimeSpeechMetrics snapshot() {
    final transcript = [
      ..._completedTranscripts,
      if (_currentTranscript.trim().isNotEmpty) _currentTranscript.trim(),
    ].join('\n');
    return RealtimeSpeechMetrics(
        transcript: transcript,
        words: _completedWords + _currentWords,
        pauseCount: _pauseCount,
        activeSpeechMs: _activeSpeechMs,
        pauseDurationMs: _pauseDurationMs,
        startedAt: _startedAt,
        lastSpeechAt: _lastSpeechAt);
  }
}

abstract interface class CoachingMetricsAggregator {
  void recordFrame();
  void recordFace(RealtimeFaceMetrics metrics);
  void recordFacialExpression(FacialExpressionPrediction prediction);
  void recordSpeech(RealtimeSpeechMetrics metrics);
  RealtimeCoachingSummary summary({required int durationMs});
}

class DefaultCoachingMetricsAggregator implements CoachingMetricsAggregator {
  int _framesAnalyzed = 0;
  int _validFrames = 0;
  double _eyeContactTotal = 0;
  double _headStabilityTotal = 0;
  double _minExpression = 1;
  double _maxExpression = 0;
  double? _previousYaw;
  double? _previousPitch;
  final Map<FacialExpression, int> _expressionCounts = {
    for (final expression in FacialExpression.values) expression: 0,
  };
  double _expressionConfidenceTotal = 0;
  int _expressionSampleCount = 0;
  RealtimeSpeechMetrics _speech = const RealtimeSpeechMetrics(
    transcript: '',
    words: 0,
    pauseCount: 0,
    activeSpeechMs: 0,
    pauseDurationMs: 0,
    startedAt: null,
    lastSpeechAt: null,
  );

  @override
  void recordFrame() => _framesAnalyzed += 1;

  @override
  void recordFace(RealtimeFaceMetrics metrics) {
    _validFrames += 1;
    final facing = (1 - (metrics.yaw.abs() / 45)).clamp(0.0, 1.0) *
        (1 - (metrics.pitch.abs() / 35)).clamp(0.0, 1.0);
    final poseDelta = _previousYaw == null
        ? 0.0
        : ((_previousYaw! - metrics.yaw).abs() +
                (_previousPitch! - metrics.pitch).abs()) /
            2;
    final stability = (1 - (poseDelta / 20)).clamp(0.0, 1.0);
    _eyeContactTotal += facing;
    _headStabilityTotal += stability;
    _minExpression = _minExpression < metrics.expression
        ? _minExpression
        : metrics.expression;
    _maxExpression = _maxExpression > metrics.expression
        ? _maxExpression
        : metrics.expression;
    _previousYaw = metrics.yaw;
    _previousPitch = metrics.pitch;
  }

  @override
  void recordFacialExpression(FacialExpressionPrediction prediction) {
    if (!prediction.isConfident) return;
    _expressionCounts[prediction.expression!] =
        (_expressionCounts[prediction.expression!] ?? 0) + 1;
    _expressionConfidenceTotal += prediction.confidence;
    _expressionSampleCount += 1;
  }

  @override
  void recordSpeech(RealtimeSpeechMetrics metrics) => _speech = metrics;

  @override
  RealtimeCoachingSummary summary({required int durationMs}) {
    final valid = _validFrames < 1 ? 1 : _validFrames;
    final safeDurationMs = durationMs < 1000 ? 1000 : durationMs;
    final activeMinutes = _speech.activeSpeechMs / 60000;
    final rate = _speech.words == 0 || _speech.activeSpeechMs < 1000
        ? null
        : (_speech.words / activeMinutes).clamp(0.0, 240.0);
    return RealtimeCoachingSummary(
      featureSetVersion: 'realtime-coaching.v2',
      modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
      durationMs: safeDurationMs,
      framesAnalyzed: _framesAnalyzed,
      confidence: _validFrames == 0
          ? 0
          : (_validFrames / (_framesAnalyzed < 1 ? 1 : _framesAnalyzed))
              .clamp(0.0, 1.0),
      voice: _speech.transcript.trim().isEmpty
          ? null
          : {
              'speakingRateWpm': rate,
              'pauseRatio': _speech.pauseRatio,
              'fillerRate': _fillerRate(_speech.transcript),
            },
      nonVerbal: _validFrames == 0
          ? null
          : {
              'eyeContactRatio': _eyeContactTotal / valid,
              'headPoseStability': _headStabilityTotal / valid,
              'expressionRange':
                  (_maxExpression - _minExpression).clamp(0.0, 1.0),
            },
      facialExpressions: _expressionSampleCount == 0
          ? null
          : FacialExpressionSummary(
              distribution: {
                for (final expression in FacialExpression.values)
                  expression: (_expressionCounts[expression] ?? 0) /
                      _expressionSampleCount,
              },
              sampleCount: _expressionSampleCount,
              meanConfidence:
                  _expressionConfidenceTotal / _expressionSampleCount,
              modelVersion: 'fer-fer2013-quantized.v1',
            ),
    );
  }

  double _fillerRate(String text) {
    final words = text
        .toLowerCase()
        .replaceAll(RegExp(r'[.,!?;:()\[\]{}"“”‘’]'), ' ')
        .split(RegExp(r'\s+'))
        .where((item) => item.isNotEmpty)
        .toList();
    if (words.isEmpty) return 0;
    const fillers = {'ừm', 'ờ', 'à', 'um', 'uh', 'uhm', 'well'};
    const fillerPhrases = {
      'kiểu như',
      'như là',
      'you know',
      'sort of',
      'kind of',
    };
    var fillerCount = 0;
    for (var index = 0; index < words.length; index += 1) {
      if (index + 1 < words.length &&
          fillerPhrases.contains('${words[index]} ${words[index + 1]}')) {
        fillerCount += 1;
        index += 1;
      } else if (fillers.contains(words[index])) {
        fillerCount += 1;
      }
    }
    return fillerCount / words.length;
  }
}

abstract class RealtimeCoachingEngine {
  Stream<String> get feedback;
  Stream<FacialExpressionPrediction> get expressions;
  bool get isRunning;
  Future<void> start();
  Future<void> stop();
  void recordTranscript(String transcript);
  void beginResponse();
  RealtimeCoachingSummary summary({required int durationMs});
  Future<void> dispose();
}

class CoachingEventBuffer {
  CoachingEventBuffer() : _feedback = StreamController<String>.broadcast();
  final StreamController<String> _feedback;
  Stream<String> get feedback => _feedback.stream;
  void add(String message) => _feedback.add(message);
  Future<void> dispose() => _feedback.close();
}
