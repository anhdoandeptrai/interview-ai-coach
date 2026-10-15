import 'package:flutter_test/flutter_test.dart';
import 'package:interview_learner/core/api/api_client.dart';

void main() {
  test('privacy settings default to public when older API payload omits flags',
      () {
    final settings = UserSettings.fromJson({
      'theme': 'system',
      'notificationsEnabled': true,
      'defaultDurationSeconds': 900,
    });

    expect(settings.publicEmail, isTrue);
    expect(settings.publicBio, isTrue);
    expect(settings.publicCv, isTrue);
    expect(settings.allowRecruiterMessages, isTrue);
    expect(settings.researchDataConsent, isFalse);
    expect(settings.geminiTextConsent, isFalse);
    expect(settings.facialScoringConsent, isFalse);
  });

  test('legacy Gemini consent is not treated as consent to external AI', () {
    final settings = UserSettings.fromJson({
      'theme': 'system',
      'notificationsEnabled': true,
      'defaultDurationSeconds': 900,
      'geminiTextConsent': true,
      'geminiTextConsentVersion': 'gemini-text-consent.v1',
    });
    expect(settings.geminiTextConsent, isFalse);
  });

  test(
      'legacy expression consent does not silently enable expanded face scoring',
      () {
    final legacy = UserSettings.fromJson({
      'theme': 'system',
      'notificationsEnabled': true,
      'defaultDurationSeconds': 900,
      'facialScoringConsent': true,
      'facialScoringConsentVersion': 'facial-scoring-consent.v1',
    });
    final current = UserSettings.fromJson({
      'theme': 'system',
      'notificationsEnabled': true,
      'defaultDurationSeconds': 900,
      'facialScoringConsent': true,
      'facialScoringConsentVersion': 'facial-scoring-consent.v2',
    });
    expect(legacy.facialScoringConsent, isFalse);
    expect(current.facialScoringConsent, isTrue);
  });

  test('public learner profile parses contact and CV details', () {
    final profile = PublicLearnerProfile.fromJson({
      'id': 'learner-1',
      'displayName': 'Practice Learner',
      'email': 'learner@example.com',
      'bio': 'Frontend developer',
      'rank': 1,
      'averageScore': 82,
      'completedSessions': 3,
      'cv': {
        'id': 'cv-1',
        'filename': 'candidate.pdf',
        'extractedText': 'TypeScript and communication',
        'updatedAt': '2026-09-06T00:00:00.000Z',
      },
    });

    expect(profile.email, 'learner@example.com');
    expect(profile.cv?.filename, 'candidate.pdf');
  });

  test('CV match parses verified evidence excerpts for learner transparency',
      () {
    final result = CvMatchResult.fromJson({
      'assessmentId': 'assessment-1',
      'status': 'SUCCEEDED',
      'document': {
        'id': 'cv-1',
        'filename': 'candidate.pdf',
        'extractionStatus': 'READY',
      },
      'score': 80,
      'threshold': 60,
      'eligibleForInterview': true,
      'matchedRequiredSkills': ['TypeScript'],
      'missingRequiredSkills': [],
      'matchedPreferredSkills': [],
      'evidence': {
        'required': [
          {'skill': 'TypeScript', 'excerpt': 'Built TypeScript services.'},
        ],
        'preferred': [],
      },
      'scoreBreakdown': {
        'requiredSkills': 70,
        'preferredSkills': 0,
        'roleContext': 10,
        'weights': {
          'requiredSkills': 70,
          'preferredSkills': 20,
          'roleContext': 10,
        },
      },
      'weights': {
        'requiredSkills': 70,
        'preferredSkills': 20,
        'roleContext': 10,
      },
      'methodology': 'CV match',
    });

    expect(result.evidence.single.skill, 'TypeScript');
    expect(result.evidence.single.excerpt, 'Built TypeScript services.');
  });

  test('document status retains the source kind for practice routing', () {
    final presentation = DocumentStatus.fromJson({
      'id': 'slides-1',
      'filename': 'deck.pdf',
      'kind': 'PRESENTATION',
      'extractionStatus': 'READY',
    });
    final legacyCv = DocumentStatus.fromJson({
      'id': 'cv-1',
      'filename': 'cv.pdf',
      'extractionStatus': 'READY',
    });

    expect(presentation.kind, 'PRESENTATION');
    expect(legacyCv.kind, 'CV');
  });

  test('coaching summary round-trips aggregated facial-expression data', () {
    final summary = CoachingSummary.fromJson({
      'featureSetVersion': 'realtime-coaching.v2',
      'modelVersion': 'on-device-coaching.v2-fer7-fer2013-v1',
      'durationMs': 120000,
      'framesAnalyzed': 600,
      'confidence': 0.82,
      'facialExpressions': {
        'distribution': {
          'angry': 0,
          'disgust': 0,
          'fear': 0,
          'happy': 0.7,
          'sad': 0,
          'surprise': 0,
          'neutral': 0.3,
        },
        'sampleCount': 40,
        'meanConfidence': 0.76,
        'modelVersion': 'fer-fer2013-quantized.v1',
      },
    });

    expect(summary.facialExpressions?.distribution['happy'], 0.7);
    expect(summary.facialExpressions?.sampleCount, 40);
    expect(summary.toJson()['facialExpressions']['modelVersion'],
        'fer-fer2013-quantized.v1');
  });

  test('media capture keeps the BE analysis status without inventing metrics',
      () {
    final capture = MediaCapture.fromJson({
      'id': 'capture-1',
      'modality': 'VIDEO',
      'status': 'ANALYZED',
      'createdAt': '2026-09-13T00:00:00.000Z',
      'analysis': {
        'status': 'INSUFFICIENT_DATA',
        'confidence': 0,
      },
    });

    expect(capture.status, 'ANALYZED');
    expect(capture.analysisStatus, 'INSUFFICIENT_DATA');
  });

  test('realtime event parser keeps the event type and nested payload', () {
    final event = RealtimeEvent.fromSse(
      id: 'event-1',
      type: 'message.created',
      rawData:
          '{"conversationId":"conversation-1","message":{"id":"message-1"}}',
    );

    expect(event.id, 'event-1');
    expect(event.type, 'message.created');
    expect(event.data['conversationId'], 'conversation-1');
    expect((event.data['message'] as Map)['id'], 'message-1');
  });
}
