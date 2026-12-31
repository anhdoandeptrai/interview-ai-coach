import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:interview_learner/core/api/api_client.dart';
import 'package:interview_learner/core/i18n/app_localizations.dart';
import 'package:interview_learner/viewmodels/learner_view_model.dart';
import 'package:interview_learner/views/learner/home_dashboard_tab.dart';
import 'package:interview_learner/views/learner/leaderboard_page.dart';
import 'package:interview_learner/views/learner/learner_home_page.dart';
import 'package:interview_learner/views/learner/practice_result_page.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    for (final family in ['Manrope', 'SpaceGrotesk']) {
      final loader = FontLoader('packages/interview_mobile_ui/$family')
        ..addFont(rootBundle
            .load('packages/interview_mobile_ui/assets/fonts/$family.ttf'));
      await loader.load();
    }
  });
  setUp(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
            const MethodChannel('plugins.it_nomads.com/flutter_secure_storage'),
            (_) async => null);
  });

  for (final spec in [(320.0, 1.0), (320.0, 1.5), (320.0, 2.0), (390.0, 1.5)]) {
    testWidgets(
        'five mobile tabs fit width ${spec.$1} at text scale ${spec.$2}',
        (tester) async {
      _viewport(tester, spec.$1);
      final api = _api();
      await tester.pumpWidget(_app(
          api,
          LearnerHomePage(
            api: api,
            session: _session(),
            profile: UserProfile(
                id: 'learner-1',
                email: 'learner@example.test',
                displayName: 'Nguyễn Minh Anh',
                roles: const ['LEARNER']),
            settings: UserSettings.fromJson(const {
              'theme': 'system',
              'notificationsEnabled': true,
              'defaultDurationSeconds': 900,
            }),
            onLocaleChanged: (_) {},
            onSignOut: () async {},
          ),
          scale: spec.$2));
      await tester.pumpAndSettle();
      for (final label in [
        'Luyện tập',
        'Việc làm',
        'Trang chủ',
        'Tin nhắn',
        'Hồ sơ'
      ]) {
        await tester.tap(find.descendant(
            of: find.byType(AppNavigationBar), matching: find.text(label)));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: label);
      }
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpAndSettle();
      api.dispose();
    });
  }

  for (final status in ['QUEUED', 'SUCCEEDED', 'FAILED']) {
    testWidgets('result $status fits small screen and large text',
        (tester) async {
      _viewport(tester, 320);
      final api = _api();
      final model = LearnerViewModel(api: api, session: _session());
      await tester.pumpWidget(_app(
          api,
          PracticeResultPage(
              viewModel: model,
              session: _practice(status),
              onStartAnotherPractice: () async {}),
          scale: 1.5));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 600));
      expect(tester.takeException(), isNull);
      if (status == 'SUCCEEDED') {
        expect(find.byType(AppScoreRing), findsOneWidget);
        expect(find.text('84'), findsOneWidget);
        final ring = tester.widget<CircularProgressIndicator>(find.descendant(
            of: find.byType(AppScoreRing),
            matching: find.byType(CircularProgressIndicator)));
        expect(ring.value, .84);
      } else {
        expect(find.text('84'), findsNothing);
        expect(find.text('0'), findsNothing);
      }
      await tester.drag(find.byType(ListView).first, const Offset(0, -500));
      await tester.pump(const Duration(milliseconds: 600));
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
      model.dispose();
      api.dispose();
    });
  }

  for (final locale in ['vi', 'en']) {
    testWidgets('result tabs remain reachable at 200% text in $locale',
        (tester) async {
      _viewport(tester, 320);
      final api = _api();
      final model = LearnerViewModel(api: api, session: _session())
        ..practiceChatLoading = false;
      await tester.pumpWidget(_app(api,
          PracticeResultPage(viewModel: model, session: _practice('SUCCEEDED')),
          scale: 2, locale: locale));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 600));
      final l10n = AppLocalizations(Locale(locale), const {});
      final tabBar = find.byType(TabBar);
      final coach = find.descendant(
          of: tabBar, matching: find.text(l10n.t('practice-result-coach-tab')));
      await tester.drag(tabBar, const Offset(-500, 0));
      await tester.pump(const Duration(milliseconds: 500));
      await tester.tap(coach);
      await tester.pumpAndSettle();
      expect(find.text(l10n.t('practice-result-coach-empty')), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump();
      model.dispose();
      api.dispose();
    });
  }

  testWidgets('queued result reveals the score when evaluation completes',
      (tester) async {
    final api = _api();
    final model = LearnerViewModel(api: api, session: _session());
    var status = 'QUEUED';
    late StateSetter update;
    await tester
        .pumpWidget(_app(api, StatefulBuilder(builder: (context, setState) {
      update = setState;
      return PracticeResultPage(viewModel: model, session: _practice(status));
    })));
    await tester.pump();
    expect(find.text('84'), findsNothing);
    update(() => status = 'SUCCEEDED');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 120));
    final ringFinder = find.descendant(
        of: find.byType(AppScoreRing),
        matching: find.byType(CircularProgressIndicator));
    expect(tester.widget<CircularProgressIndicator>(ringFinder).value,
        inExclusiveRange(0, .84));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('84'), findsOneWidget);
    expect(tester.widget<CircularProgressIndicator>(ringFinder).value, .84);
    update(() {});
    await tester.pump();
    expect(tester.widget<CircularProgressIndicator>(ringFinder).value, .84);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump();
    model.dispose();
    api.dispose();
  });

  testWidgets('weekly activity and populated ranking render supplied data',
      (tester) async {
    _viewport(tester, 320);
    final api = _api();
    final model = LearnerViewModel(api: api, session: _session())
      ..historyLoading = false
      ..leaderboardLoading = false
      ..opportunitiesLoading = false
      ..history = [_practice('SUCCEEDED')]
      ..publicLeaderboard = [
        for (var rank = 1; rank <= 3; rank++)
          PublicLeaderboardEntry(
              id: 'candidate-$rank',
              rank: rank,
              displayName: 'Ứng viên số $rank',
              averageScore: 96 - rank.toDouble(),
              completedSessions: 12),
      ];
    await tester.pumpWidget(_app(
        api,
        Scaffold(
            body: HomeDashboardTab(
          viewModel: model,
          profile: UserProfile(
              id: 'learner-1',
              email: 'test@example.test',
              displayName: 'Minh Anh',
              roles: const ['LEARNER']),
          onInterview: () async {},
          onResume: () async {},
          onJobs: () {},
          onLeaderboard: () {},
          onLearner: (_) {},
        )),
        scale: 1.5));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Ứng viên số 3'), 240,
        scrollable: find.byType(Scrollable).first);
    expect(find.text('Ứng viên số 3'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester
        .pumpWidget(_app(api, LeaderboardPage(viewModel: model), scale: 1.5));
    await tester.pumpAndSettle();
    expect(find.text('#1'), findsOneWidget);
    expect(find.text('Ứng viên số 3'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    model.dispose();
    api.dispose();
  });
}

void _viewport(WidgetTester tester, double width) {
  tester.view.physicalSize = Size(width, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

ApiClient _api() => ApiClient(
    baseUrl: 'https://mobile.test/api/v1',
    client: MockClient((request) async {
      final Object result;
      final int status;
      if (request.url.path.endsWith('/realtime/ticket')) {
        result = {};
        status = 401;
      } else if (request.url.path.endsWith('/notifications')) {
        result = {'items': [], 'unreadCount': 0};
        status = 200;
      } else if (request.url.path.endsWith('/chat/messages')) {
        result = {'messages': []};
        status = 200;
      } else {
        result = [];
        status = 200;
      }
      return http.Response(jsonEncode(result), status,
          headers: const {'content-type': 'application/json'});
    }));

Session _session() => Session(
        accessToken: 'test-access',
        refreshToken: 'test-refresh',
        user: const {
          'id': 'learner-1',
          'roles': ['LEARNER']
        });

PracticeSession _practice(String status) => PracticeSession(
      id: 'session-result',
      status: 'COMPLETED',
      currentQuestionOrder: 0,
      createdAt: DateTime.now(),
      questionSet: QuestionSet(
          id: 'set-1',
          title: 'Luyện phỏng vấn',
          status: 'PUBLISHED',
          mode: 'INTERVIEW',
          language: 'vi',
          durationSeconds: 300,
          questions: []),
      evaluation: PracticeEvaluation(
          status: status,
          score: status == 'SUCCEEDED' ? 84 : null,
          summary: status == 'SUCCEEDED'
              ? 'Câu trả lời rõ ràng, có ví dụ thực tế.'
              : null),
    );

Widget _app(ApiClient api, Widget child,
        {double scale = 1, String locale = 'vi'}) =>
    MaterialApp(
      theme: AppTheme.light(),
      locale: Locale(locale),
      supportedLocales: const [Locale('vi'), Locale('en')],
      localizationsDelegates: [
        AppLocalizationsDelegate(api),
        ...GlobalMaterialLocalizations.delegates
      ],
      builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: TextScaler.linear(scale)),
          child: child!),
      home: child,
    );
