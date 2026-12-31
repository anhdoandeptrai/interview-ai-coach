import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:interview_learner/core/api/api_client.dart';
import 'package:interview_learner/core/i18n/app_localizations.dart';
import 'package:interview_learner/viewmodels/learner_view_model.dart';
import 'package:interview_learner/views/learner/practice_camera_page.dart';

void main() {
  group('LearnerViewModel.saveAnswer', () {
    test('keeps the saved response revision available when resuming', () async {
      final client = MockClient((request) async => _jsonResponse({
            'answer': {
              'id': 'answer-1',
              'questionId': 'question-1',
              'response': 'I led a project.',
              'revision': 1,
              'answeredAt': DateTime.utc(2026, 1, 1).toIso8601String(),
            },
            'session': {
              'id': 'session-1',
              'status': 'IN_PROGRESS',
              'currentQuestionOrder': 1,
            },
          }, 200));
      final api =
          ApiClient(baseUrl: 'https://test.local/api/v1', client: client);
      final viewModel = _viewModel(api);
      final question = viewModel.practiceSession!.questionSet.questions.first;

      await viewModel.saveAnswer(question, 'I led a project.');

      expect(viewModel.practiceSession!.currentQuestionOrder, 1);
      expect(viewModel.practiceSession!.answers, hasLength(1));
      expect(viewModel.practiceSession!.answers.single.response,
          'I led a project.');
      expect(viewModel.practiceSession!.answers.single.revision, 1);
      viewModel.preparePracticeResume();
      expect(viewModel.answerRevision, 1);

      viewModel.dispose();
      client.close();
    });
  });

  group('LearnerViewModel.completePractice', () {
    test('keeps the room active when the completion request fails', () async {
      final paths = <String>[];
      final client = MockClient((request) async {
        paths.add(request.url.path);
        return _jsonResponse({'message': 'offline'}, 503);
      });
      final api =
          ApiClient(baseUrl: 'https://test.local/api/v1', client: client);
      final viewModel = _viewModel(api);

      final completed = await viewModel.completePractice();

      expect(completed, isFalse);
      expect(viewModel.practiceSession?.status, 'IN_PROGRESS');
      expect(viewModel.error, contains('offline'));
      expect(paths, ['/api/v1/practice/sessions/session-1/complete']);

      viewModel.dispose();
      client.close();
    });

    test('keeps a completed session available when evaluation is queued',
        () async {
      final paths = <String>[];
      final client = MockClient((request) async {
        paths.add(request.url.path);
        if (request.url.path.endsWith('/complete')) {
          return _jsonResponse(_sessionJson(status: 'COMPLETED'), 201);
        }
        if (request.url.path.endsWith('/evaluate')) {
          return _jsonResponse(
            _sessionJson(
              status: 'COMPLETED',
              evaluationStatus: 'QUEUED',
            ),
            201,
          );
        }
        if (request.url.path == '/api/v1/practice/sessions') {
          return _jsonResponse([], 200);
        }
        return _jsonResponse({'message': 'unexpected request'}, 500);
      });
      final api =
          ApiClient(baseUrl: 'https://test.local/api/v1', client: client);
      final viewModel = _viewModel(api);

      final completed = await viewModel.completePractice();

      expect(completed, isTrue);
      expect(viewModel.practiceSession?.status, 'COMPLETED');
      expect(viewModel.practiceSession?.evaluation?.status, 'QUEUED');
      expect(paths, contains('/api/v1/practice/sessions/session-1/evaluate'));
      expect(
          paths, isNot(contains('/api/v1/practice/sessions/session-1/media')));

      viewModel.dispose();
      client.close();
    });

    test('opens results when evaluation enqueue fails and permits retry',
        () async {
      final paths = <String>[];
      var evaluationAttempts = 0;
      final client = MockClient((request) async {
        paths.add(request.url.path);
        if (request.url.path.endsWith('/complete')) {
          return _jsonResponse(_sessionJson(status: 'COMPLETED'), 201);
        }
        if (request.url.path.endsWith('/evaluate')) {
          evaluationAttempts += 1;
          if (evaluationAttempts == 1) {
            return _jsonResponse({'message': 'worker queue unavailable'}, 503);
          }
          return _jsonResponse(
            _sessionJson(
              status: 'COMPLETED',
              evaluationStatus: 'QUEUED',
            ),
            201,
          );
        }
        if (request.url.path == '/api/v1/practice/sessions/session-1') {
          return _jsonResponse(
            _sessionJson(
              status: 'COMPLETED',
              evaluationStatus: 'FAILED',
            ),
            200,
          );
        }
        if (request.url.path == '/api/v1/practice/sessions') {
          return _jsonResponse([], 200);
        }
        return _jsonResponse({'message': 'unexpected request'}, 500);
      });
      final api =
          ApiClient(baseUrl: 'https://test.local/api/v1', client: client);
      final viewModel = _viewModel(api);

      final completed = await viewModel.completePractice();
      expect(completed, isTrue);
      expect(viewModel.practiceSession?.status, 'COMPLETED');
      expect(viewModel.practiceSession?.evaluation?.status, 'FAILED');
      expect(viewModel.practicePhase, PracticeFlowPhase.failed);

      await viewModel.retryEvaluation();
      expect(viewModel.practiceSession?.evaluation?.status, 'QUEUED');
      expect(evaluationAttempts, 2);

      viewModel.dispose();
      client.close();
    });
  });

  group('PracticeCameraPage completion navigation', () {
    testWidgets(
        'small room with 200% text keeps question and completion usable',
        (tester) async {
      tester.view.physicalSize = const Size(320, 720);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final callbacks = <String>[];
      await _showCameraRoom(tester, callbacks,
          summaries: [], completeResults: [true], textScale: 2);
      expect(tester.takeException(), isNull);
      expect(find.text('Tell me about a project.'), findsOneWidget);
      // Locate the real completion action by label, including icon-button subclasses.
      final completion = find.ancestor(
          of: find.text('finish practice'),
          matching: find.byWidgetPredicate((w) => w is FilledButton));
      await tester.scrollUntilVisible(completion, 250,
          scrollable: find.byType(Scrollable).first);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.tap(completion);
      await tester.pumpAndSettle();
      expect(callbacks, ['answer', 'summary', 'complete']);
      expect(find.text('home'), findsOneWidget);
    });

    testWidgets('saves answer and summary, then returns exactly one route',
        (tester) async {
      final callbacks = <String>[];
      final summaries = <Map<String, dynamic>>[];
      await _showCameraRoom(tester, callbacks,
          summaries: summaries, completeResults: [true]);

      await _finish(tester);

      expect(callbacks, ['answer', 'summary', 'complete']);
      expect(find.text('home'), findsOneWidget);
      expect(find.text('finish practice'), findsNothing);
    });

    testWidgets('stays in the room and permits retry when completion fails',
        (tester) async {
      final callbacks = <String>[];
      final summaries = <Map<String, dynamic>>[];
      await _showCameraRoom(tester, callbacks,
          summaries: summaries, completeResults: [false, true]);

      await _finish(tester);

      expect(callbacks, ['answer', 'summary', 'complete']);
      expect(find.text('home'), findsNothing);
      expect(find.byType(PracticeCameraPage), findsOneWidget);

      await _finish(tester);

      expect(
          callbacks, ['answer', 'summary', 'complete', 'summary', 'complete']);
      expect(summaries, hasLength(2));
      expect(summaries[1], summaries[0]);
      expect(find.text('home'), findsOneWidget);
    });

    testWidgets('does not resubmit a summary restored from the server',
        (tester) async {
      final callbacks = <String>[];
      final summaries = <Map<String, dynamic>>[];
      await _showCameraRoom(
        tester,
        callbacks,
        summaries: summaries,
        completeResults: [true],
        hasSavedSummary: true,
      );

      await _finish(tester);

      expect(callbacks, ['answer', 'complete']);
      expect(summaries, isEmpty);
      expect(find.text('home'), findsOneWidget);
    });

    testWidgets('discards an unsaved spoken transcript on confirmed exit',
        (tester) async {
      final callbacks = <String>[];
      await _showCameraRoom(tester, callbacks,
          summaries: [], completeResults: []);

      expect(find.byType(TextField), findsNothing);
      expect(find.text('I led a project.'), findsOneWidget);
      expect(find.byIcon(Icons.videocam_off_outlined), findsNothing);
      await tester.tap(find.byTooltip('close'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('leave practice'));
      await tester.pumpAndSettle();

      expect(callbacks, ['cancel']);
      expect(find.text('home'), findsOneWidget);
    });
  });
}

LearnerViewModel _viewModel(ApiClient api) {
  final viewModel = LearnerViewModel(
    api: api,
    session: Session(
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: const {'id': 'learner-1'},
    ),
  );
  viewModel.practiceSession = PracticeSession.fromJson(
    _sessionJson(status: 'IN_PROGRESS'),
  );
  return viewModel;
}

Map<String, dynamic> _sessionJson({
  required String status,
  String? evaluationStatus,
}) =>
    {
      'id': 'session-1',
      'status': status,
      'currentQuestionOrder': 0,
      'questionSet': {
        'id': 'question-set-1',
        'title': 'Practice',
        'status': 'PUBLISHED',
        'mode': 'INTERVIEW',
        'language': 'vi',
        'durationSeconds': 900,
        'questions': [
          {
            'id': 'question-1',
            'prompt': 'Tell me about a project.',
            'category': 'experience',
            'difficulty': 'EASY',
            'order': 0,
          }
        ],
      },
      'answers': const [],
      'coachingStatus': 'INSUFFICIENT_DATA',
      'coachingSummary': {
        'featureSetVersion': 'realtime-coaching.v2',
        'modelVersion': 'on-device-coaching.v2-fer7-fer2013-v1',
        'durationMs': 1000,
        'framesAnalyzed': 0,
        'confidence': 0,
      },
      if (evaluationStatus != null)
        'evaluation': {
          'status': evaluationStatus,
          'score': null,
          'feedback': null,
        },
    };

http.Response _jsonResponse(Object value, int statusCode) => http.Response(
      jsonEncode(value),
      statusCode,
      headers: const {'content-type': 'application/json'},
    );

Future<void> _showCameraRoom(
  WidgetTester tester,
  List<String> callbacks, {
  required List<Map<String, dynamic>> summaries,
  required List<bool> completeResults,
  bool hasSavedSummary = false,
  double textScale = 1,
}) async {
  var completionAttempt = 0;
  await tester.pumpWidget(
    MaterialApp(
      builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!),
      localizationsDelegates: const [_TestLocalizationsDelegate()],
      home: Builder(
        builder: (homeContext) => Scaffold(
          body: Column(
            children: [
              const Text('home'),
              TextButton(
                onPressed: () => Navigator.of(homeContext).push<void>(
                  MaterialPageRoute(
                    builder: (_) => PracticeCameraPage(
                      session: _sessionForWidget(
                        hasSavedSummary: hasSavedSummary,
                      ),
                      onSaveAnswer: (_, __) async => callbacks.add('answer'),
                      onSubmitCoachingSummary: (summary) async {
                        callbacks.add('summary');
                        summaries.add(summary.toJson());
                      },
                      onCompletePractice: () async {
                        callbacks.add('complete');
                        return completeResults[completionAttempt++];
                      },
                      onCancelPractice: () async => callbacks.add('cancel'),
                    ),
                  ),
                ),
                child: const Text('open room'),
              ),
            ],
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open room'));
  await tester.pumpAndSettle();
}

Future<void> _finish(WidgetTester tester) async {
  final finish = find.byTooltip('finish practice');
  await tester.tap(finish);
  await tester.pumpAndSettle();
}

PracticeSession _sessionForWidget({bool hasSavedSummary = false}) =>
    PracticeSession(
      id: 'session-1',
      status: 'IN_PROGRESS',
      currentQuestionOrder: 0,
      questionSet: QuestionSet(
        id: 'question-set-1',
        title: 'Practice',
        status: 'PUBLISHED',
        mode: 'INTERVIEW',
        language: 'vi',
        durationSeconds: 900,
        questions: [
          Question(
            id: 'question-1',
            prompt: 'Tell me about a project.',
            category: 'experience',
            difficulty: 'EASY',
            order: 0,
          ),
        ],
      ),
      answers: [
        SessionAnswer(
          id: 'answer-1',
          questionId: 'question-1',
          response: 'I led a project.',
          revision: 1,
          answeredAt: DateTime(2026),
        ),
      ],
      coachingSummary: hasSavedSummary
          ? CoachingSummary(
              featureSetVersion: 'realtime-coaching.v2',
              modelVersion: 'on-device-coaching.v2-fer7-fer2013-v1',
              durationMs: 1000,
              framesAnalyzed: 0,
              confidence: 0,
            )
          : null,
    );

class _TestLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _TestLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) => true;

  @override
  Future<AppLocalizations> load(Locale locale) => SynchronousFuture(
        AppLocalizations(locale, const {
          'live-camera-finish': 'finish practice',
          'live-camera-completion-failed':
              'Could not complete the practice. Try again.',
          'live-camera-empty-answer': 'answer required',
          'common-close': 'close',
          'live-camera-exit-title': 'leave practice?',
          'live-camera-exit-action': 'leave practice',
          'live-camera-exit-message': 'Answers are deleted when you leave.',
          'common-cancel': 'cancel',
        }),
      );

  @override
  bool shouldReload(_TestLocalizationsDelegate old) => false;
}
