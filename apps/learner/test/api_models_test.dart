import 'package:flutter_test/flutter_test.dart';
import 'package:interview_learner/core/api/api_client.dart';

void main() {
  test('privacy settings default to public when older API payload omits flags', () {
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
}
