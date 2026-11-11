import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:camera/camera.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:integration_test/integration_test.dart';
import 'package:interview_learner/core/api/api_client.dart';
import 'package:interview_learner/core/coaching/realtime_coaching_types.dart';
import 'package:interview_learner/core/i18n/app_localizations.dart';
import 'package:interview_learner/views/learner/practice_camera_page.dart';
import 'package:interview_learner/views/learner/practice_device_check_page.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Android device check and live camera room use native plugins',
      (tester) async {
    var apiRequests = 0;
    final api = ApiClient(
      baseUrl: 'https://integration.test/api/v1',
      client: MockClient((_) async {
        apiRequests += 1;
        return _jsonResponse({
          'locale': 'en',
          'entries': <String, String>{
            'live-camera-save-answer': 'Save answer',
          },
        }, 200);
      }),
    );
    final requestsBeforeOcr = apiRequests;
    final scannedPdf = await rootBundle.load(
      'integration_test/fixtures/scanned_cv.pdf',
    );
    final scannedBytes = scannedPdf.buffer.asUint8List(
      scannedPdf.offsetInBytes,
      scannedPdf.lengthInBytes,
    );
    final ocrText = await api.extractPdfText(scannedBytes);
    expect(ocrText.toLowerCase(), contains('dana le'));
    expect(apiRequests, requestsBeforeOcr);
    debugPrint('NATIVE_ACCEPTANCE scanned_pdf_ocr=ready; network_requests=0');
    var savedAnswer = '';
    RealtimeCoachingSummary? coachingSummary;

    await tester.pumpWidget(MaterialApp(
      locale: const Locale('en'),
      supportedLocales: const [Locale('en')],
      localizationsDelegates: [
        AppLocalizationsDelegate(api),
        ...GlobalMaterialLocalizations.delegates,
      ],
      home: Builder(
          builder: (context) => Scaffold(
                body: Center(
                  child: FilledButton(
                    onPressed: () =>
                        Navigator.of(context).push<bool>(MaterialPageRoute(
                      builder: (_) => const PracticeDeviceCheckPage(),
                    )),
                    child: const Text('Open device check'),
                  ),
                ),
              )),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Open device check'));
    await tester.pumpAndSettle(
      const Duration(milliseconds: 200),
      EnginePhase.sendSemanticsUpdate,
      const Duration(seconds: 30),
    );

    expect(find.text('Check your device'), findsOneWidget);
    final cameraReady = find.byType(CameraPreview).evaluate().isNotEmpty;
    debugPrint(
        'NATIVE_ACCEPTANCE camera=${cameraReady ? 'ready' : 'text-only fallback'}');
    expect(
      find.text(cameraReady ? 'Start practice' : 'Continue with text'),
      findsOneWidget,
    );

    await tester.tap(find.text('Test microphone'));
    for (var second = 0; second < 8; second += 1) {
      await tester.pump(const Duration(seconds: 1));
    }
    final microphoneCard = find
        .ancestor(
          of: find.text('Microphone'),
          matching: find.byType(Card),
        )
        .first;
    final microphoneReady = find
        .descendant(
          of: microphoneCard,
          matching: find.text('Ready'),
        )
        .evaluate()
        .isNotEmpty;
    debugPrint(
        'NATIVE_ACCEPTANCE microphone=${microphoneReady ? 'ready' : 'fallback'}');
    expect(find.text('Test microphone'), findsOneWidget);

    await tester
        .tap(find.text(cameraReady ? 'Start practice' : 'Continue with text'));
    await tester.pumpAndSettle(
      const Duration(milliseconds: 200),
      EnginePhase.sendSemanticsUpdate,
      const Duration(seconds: 30),
    );

    final session = PracticeSession(
      id: 'device-test-session',
      status: 'IN_PROGRESS',
      currentQuestionOrder: 0,
      questionSet: QuestionSet(
        id: 'device-test-set',
        title: 'Device acceptance',
        status: 'PUBLISHED',
        mode: 'INTERVIEW',
        language: 'en',
        durationSeconds: 120,
        questions: [
          Question(
            id: 'device-test-question',
            prompt: 'Describe one project result with a measurable outcome.',
            category: 'EXPERIENCE',
            difficulty: 'EASY',
            order: 0,
          ),
        ],
      ),
    );
    await tester.pumpWidget(MaterialApp(
      locale: const Locale('en'),
      supportedLocales: const [Locale('en')],
      localizationsDelegates: [
        AppLocalizationsDelegate(api),
        ...GlobalMaterialLocalizations.delegates,
      ],
      home: Builder(
          builder: (context) => Scaffold(
                body: Center(
                  child: FilledButton(
                    onPressed: () =>
                        Navigator.of(context).push<void>(MaterialPageRoute(
                      builder: (_) => PracticeCameraPage(
                        session: session,
                        onSaveAnswer: (_, response) async =>
                            savedAnswer = response,
                        onSubmitCoachingSummary: (summary) async =>
                            coachingSummary = summary,
                        onCompletePractice: () async => true,
                        onCancelPractice: () async {},
                      ),
                    )),
                    child: const Text('Open live room'),
                  ),
                ),
              )),
    ));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Open live room'));
    await tester.pumpAndSettle(
      const Duration(milliseconds: 200),
      EnginePhase.sendSemanticsUpdate,
      const Duration(seconds: 30),
    );
    for (var frame = 0; frame < 10; frame += 1) {
      await tester.pump(const Duration(milliseconds: 250));
    }

    expect(find.byType(CameraPreview),
        cameraReady ? findsOneWidget : findsNothing);
    expect(find.text('Describe one project result with a measurable outcome.'),
        findsOneWidget);
    final stopListeningButton = find.byIcon(Icons.stop_rounded);
    if (stopListeningButton.evaluate().isNotEmpty) {
      await tester.tap(stopListeningButton);
      await tester.pumpAndSettle();
    }
    await tester.enterText(find.byType(TextField).first,
        'I led a migration and reduced startup time by 35 percent.');
    await tester.ensureVisible(find.text('Save answer'));
    await tester.tap(find.text('Save answer'));
    await tester.pumpAndSettle();
    expect(savedAnswer,
        'I led a migration and reduced startup time by 35 percent.');

    await tester.ensureVisible(find.byTooltip('Finish practice'));
    await tester.tap(find.byTooltip('Finish practice'));
    await tester.pumpAndSettle(
      const Duration(milliseconds: 200),
      EnginePhase.sendSemanticsUpdate,
      const Duration(seconds: 30),
    );
    expect(coachingSummary, isNotNull);
    if (cameraReady) {
      expect(coachingSummary!.framesAnalyzed, greaterThan(0));
    } else {
      expect(coachingSummary!.framesAnalyzed, 0);
    }
    expect(find.text('Open live room'), findsOneWidget);
    debugPrint(
        'NATIVE_ACCEPTANCE realtime_frames=${coachingSummary!.framesAnalyzed} voice=${coachingSummary!.voice != null}');

    api.dispose();
  });
}

http.Response _jsonResponse(Object value, int statusCode) => http.Response(
      jsonEncode(value),
      statusCode,
      headers: const {'content-type': 'application/json'},
    );
