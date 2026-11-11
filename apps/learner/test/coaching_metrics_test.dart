import 'dart:typed_data';

import 'package:camera/camera.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:interview_learner/core/coaching/facial_expression.dart';
import 'package:interview_learner/core/coaching/live_expression_labels.dart';
import 'package:interview_learner/core/coaching/local_expression_classifier.dart';
import 'package:interview_learner/core/coaching/realtime_coaching_types.dart';
import 'package:interview_learner/core/i18n/local_vietnamese.dart';

void main() {
  test('live expression labels use interview-friendly Vietnamese wording', () {
    const expectedKeys = {
      FacialExpression.angry: 'live-camera-expression-angry',
      FacialExpression.disgust: 'live-camera-expression-disgust',
      FacialExpression.fear: 'live-camera-expression-fear',
      FacialExpression.happy: 'live-camera-expression-happy',
      FacialExpression.sad: 'live-camera-expression-sad',
      FacialExpression.surprise: 'live-camera-expression-surprise',
      FacialExpression.neutral: 'live-camera-expression-neutral',
    };

    for (final entry in expectedKeys.entries) {
      expect(liveExpressionLabelKey(entry.key), entry.value);
      expect(localVietnameseCatalog[entry.value], isNotNull);
    }
    expect(
      liveExpressionLabelKey(null),
      'live-camera-expression-uncertain',
    );
    expect(
      localVietnameseCatalog['live-camera-expression-neutral'],
      'Tập trung',
    );
    expect(
      localVietnameseCatalog['live-camera-expression-uncertain'],
      'chưa nhận diện rõ',
    );
  });

  test('aggregator normalizes realtime face metrics and confidence', () {
    final aggregator = DefaultCoachingMetricsAggregator();

    aggregator.recordFrame();
    aggregator.recordFace(const RealtimeFaceMetrics(
      yaw: 0,
      pitch: 0,
    ));
    aggregator.recordFrame();
    aggregator.recordFace(const RealtimeFaceMetrics(
      yaw: 10,
      pitch: 5,
    ));

    final summary = aggregator.summary(durationMs: 500);

    expect(summary.durationMs, 1000);
    expect(summary.framesAnalyzed, 2);
    expect(summary.confidence, 1);
    expect(summary.nonVerbal?['eyeContactRatio'], greaterThan(0.7));
    expect(summary.nonVerbal?['headPoseStability'], greaterThan(0.7));
    expect(summary.nonVerbal?.containsKey('expressionRange'), isFalse);
  });

  test('speech analyzer tracks pauses and technical words without filtering',
      () {
    final speech = DefaultRealtimeSpeechAnalyzer();
    final start = DateTime(2026, 1, 1, 10);

    speech.recordTranscript(
      'Tôi thiết kế REST API và Redis caching',
      at: start,
    );
    speech.recordTranscript(
      'Tôi thiết kế REST API và Redis caching CI/CD',
      at: start.add(const Duration(seconds: 2)),
    );

    final aggregator = DefaultCoachingMetricsAggregator();
    aggregator.recordSpeech(speech.snapshot());
    final summary = aggregator.summary(durationMs: 60 * 1000);

    expect(summary.voice?['fillerRate'], 0);
    expect(summary.voice?['pauseRatio'], greaterThan(0));
    expect(summary.voice?['speakingRateWpm'], greaterThan(0));
  });

  test('speech analyzer separates answers and excludes the prompt gap', () {
    final speech = DefaultRealtimeSpeechAnalyzer();
    final start = DateTime(2026, 1, 1, 10);
    speech.recordTranscript('Tôi trình bày luận điểm', at: start);
    speech.recordTranscript(
      'Tôi trình bày luận điểm bằng số liệu',
      at: start.add(const Duration(seconds: 2)),
    );
    final beforeNextQuestion = speech.snapshot();

    speech.beginResponse();
    speech.recordTranscript(
      'Thông điệp tiếp theo dành cho khán giả',
      at: start.add(const Duration(minutes: 1)),
    );
    final afterNextQuestion = speech.snapshot();

    expect(afterNextQuestion.words, greaterThan(beforeNextQuestion.words));
    expect(afterNextQuestion.transcript, contains('Tôi trình bày luận điểm'));
    expect(
        afterNextQuestion.pauseDurationMs, beforeNextQuestion.pauseDurationMs);
    expect(afterNextQuestion.pauseCount, beforeNextQuestion.pauseCount);
  });

  test('filler detector does not flag ordinary nhu and counts filler phrases',
      () {
    final ordinarySpeech = DefaultRealtimeSpeechAnalyzer();
    ordinarySpeech.recordTranscript('Ý tưởng như vậy phù hợp với khán giả');
    final ordinarySummary = DefaultCoachingMetricsAggregator()
      ..recordSpeech(ordinarySpeech.snapshot());
    expect(
      ordinarySummary.summary(durationMs: 5000).voice?['fillerRate'],
      0,
    );

    final fillerSpeech = DefaultRealtimeSpeechAnalyzer();
    fillerSpeech.recordTranscript('Kiểu như phương án này');
    final fillerSummary = DefaultCoachingMetricsAggregator()
      ..recordSpeech(fillerSpeech.snapshot());
    expect(
      fillerSummary.summary(durationMs: 5000).voice?['fillerRate'],
      closeTo(0.2, 0.001),
    );

    final englishPhrase = DefaultRealtimeSpeechAnalyzer()
      ..recordTranscript('I like this design');
    final englishSummary = DefaultCoachingMetricsAggregator()
      ..recordSpeech(englishPhrase.snapshot());
    expect(
      englishSummary.summary(durationMs: 5000).voice?['fillerRate'],
      0,
    );
  });

  test('live speech metrics count Vietnamese fillers and expose speaking rate',
      () {
    final speech = DefaultRealtimeSpeechAnalyzer();
    final start = DateTime(2026, 1, 1, 10);
    speech.recordTranscript('Ờ, ừ... mình sẽ trả lời', at: start);
    speech.recordTranscript(
      'Ờ, ừ... mình sẽ trả lời câu hỏi',
      at: start.add(const Duration(seconds: 2)),
    );

    final metrics = speech.snapshot();

    expect(metrics.fillerCount, 2);
    expect(metrics.fillerRate, closeTo(2 / 8, 0.001));
    expect(metrics.speakingRateWpm, greaterThan(0));
  });

  test('voice summary is available when camera frames are unavailable', () {
    final speech = DefaultRealtimeSpeechAnalyzer()
      ..recordTranscript('Thông điệp chính là giảm độ trễ 30 phần trăm');
    final aggregator = DefaultCoachingMetricsAggregator()
      ..recordSpeech(speech.snapshot());
    final summary = aggregator.summary(durationMs: 5000);

    expect(summary.framesAnalyzed, 0);
    expect(summary.confidence, 0);
    expect(summary.voice?['fillerRate'], 0);
    expect(summary.nonVerbal, isNull);
  });

  test('empty coaching stays insufficient instead of fabricating score signals',
      () {
    final summary = DefaultCoachingMetricsAggregator().summary(durationMs: 0);

    expect(summary.durationMs, 1000);
    expect(summary.framesAnalyzed, 0);
    expect(summary.confidence, 0);
    expect(summary.voice, isNull);
    expect(summary.nonVerbal, isNull);
  });

  test('FER output ordering maps all seven classes and rejects low confidence',
      () {
    for (var index = 0; index < ferModelClassOrder.length; index++) {
      final scores = List<double>.filled(7, 0);
      scores[index] = 1;
      expect(
        facialExpressionPredictionFromScores(scores).expression,
        ferModelClassOrder[index],
      );
    }

    final uncertain = facialExpressionPredictionFromScores([
      0.1,
      0.1,
      0.1,
      0.2,
      0.2,
      0.1,
      0.2,
    ]);
    expect(uncertain.expression, isNull);
    expect(uncertain.isConfident, isFalse);
  });

  test(
      'expression smoothing reduces class flicker and no face resets to unknown',
      () {
    final smoother = FacialExpressionSmoother(windowSize: 5);
    final happy = FacialExpressionPrediction(
      expression: FacialExpression.happy,
      confidence: 0.8,
    );
    final neutral = FacialExpressionPrediction(
      expression: FacialExpression.neutral,
      confidence: 0.8,
    );

    expect(smoother.add(happy).expression, FacialExpression.happy);
    expect(smoother.add(neutral).expression, FacialExpression.happy);
    expect(smoother.add(neutral).expression, FacialExpression.neutral);
    expect(smoother.add(null).expression, isNull);
    expect(smoother.add(neutral).expression, FacialExpression.neutral);
  });

  test('model-not-loaded and invalid face return uncertain instead of throwing',
      () async {
    final classifier = LocalTfliteExpressionClassifier(
      clockwiseRotationDegrees: 90,
    );
    // ignore: deprecated_member_use
    final image = CameraImage.fromPlatformData({
      'width': 1,
      'height': 1,
      'format': 35,
      'planes': const [],
    });

    final prediction = await classifier.classify(image, null);

    expect(prediction.expression, isNull);
    expect(classifier.isReady, isFalse);
    await classifier.dispose();
  });

  test('face crop preprocessing stays local and normalizes grayscale pixels',
      () {
    final normalized = ExpressionImagePreprocessor.resizeFaceCrop(
      grayscale: Uint8List.fromList([128, 128, 128, 128]),
      width: 2,
      height: 2,
      region: const FaceRegion(left: 0, top: 0, width: 1, height: 1),
      clockwiseRotationDegrees: 0,
    );

    expect(normalized.length, 64 * 64);
    expect(normalized[0], closeTo(128 / 127.5 - 1, 0.001));
    expect(normalized.last, closeTo(128 / 127.5 - 1, 0.001));
  });
}
