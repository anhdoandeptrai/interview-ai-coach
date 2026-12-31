import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:interview_learner/core/api/api_client.dart';
import 'package:interview_learner/core/i18n/app_localizations.dart';
import 'package:interview_learner/core/storage/token_store.dart';
import 'package:interview_learner/viewmodels/auth_view_model.dart';
import 'package:interview_learner/viewmodels/learner_view_model.dart';
import 'package:interview_learner/views/auth/login_page.dart';
import 'package:interview_learner/views/learner/inbox_tab.dart';
import 'package:interview_learner/views/learner/notifications_sheet.dart';
import 'package:interview_learner/views/learner/opportunities_tab.dart';
import 'package:interview_learner/views/learner/practice_setup_sheet.dart';
import 'package:interview_learner/views/learner/practice_device_check_page.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    for (final family in ['Manrope', 'SpaceGrotesk']) {
      await (FontLoader('packages/interview_mobile_ui/$family')
            ..addFont(rootBundle
                .load('packages/interview_mobile_ui/assets/fonts/$family.ttf')))
          .load();
    }
  });

  for (final locale in ['vi', 'en']) {
    testWidgets('populated jobs and inbox fit 320px with 200% text in $locale',
        (tester) async {
      _phone(tester);
      final api = _api();
      final model = _model(api)
        ..opportunities = [_job()]
        ..conversations = [_conversation()];
      var practices = 0;
      Conversation? opened;
      await tester.pumpWidget(_app(
          OpportunitiesTab(
              viewModel: model,
              onPracticeReady: () async {},
              onStartPractice: () async => practices++,
              onOpenNotifications: () async {},
              unreadNotificationCount: 0,
              initials: 'DL',
              onOpenProfile: () {}),
          locale: locale));
      await tester.pumpAndSettle();
      final practice = find.widgetWithText(
          FilledButton, _t(locale, 'practice-start-session'));
      await tester.scrollUntilVisible(practice, 200,
          scrollable: find.byType(Scrollable).first);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(tester.getSize(practice).height, greaterThanOrEqualTo(48));
      await tester.tap(practice);
      expect(practices, 1);
      await tester.pumpWidget(_app(
          InboxTab(
              viewModel: model,
              onOpenNotifications: () async {},
              unreadNotificationCount: 0,
              initials: 'DL',
              onOpenProfile: () {},
              onOpenConversation: (conversation) async =>
                  opened = conversation),
          locale: locale));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('Flutter internship'));
      expect(opened?.id, 'thread-1');
      await tester.enterText(find.byType(TextField), 'no match');
      await tester.pumpAndSettle();
      expect(find.text(_t(locale, 'inbox-search-empty-title')), findsOneWidget);
      await tester.tap(find.byTooltip(_t(locale, 'common-clear')));
      await tester.pumpAndSettle();
      expect(find.text('Flutter internship'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      model.dispose();
      api.dispose();
    });

    testWidgets(
        'notifications fit large text and mark all only once in $locale',
        (tester) async {
      _phone(tester);
      final response = Completer<http.Response>();
      var requests = 0;
      final api = ApiClient(
          baseUrl: 'https://mobile.test/api/v1',
          client: MockClient((request) {
            requests++;
            return response.future;
          }));
      final model = _model(api)
        ..notifications = [
          _notification('1', 'MESSAGE'),
          _notification('2', 'PRACTICE_READY')
        ]
        ..unreadNotificationCount = 2;
      await tester.pumpWidget(
          _app(NotificationsSheet(viewModel: model), locale: locale));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      final markAll = find.byKey(const ValueKey('notifications-mark-all'));
      await tester.tap(markAll);
      await tester.pump();
      expect(tester.widget<TextButton>(markAll).onPressed, isNull);
      expect(requests, 1);
      expect(model.unreadNotificationCount, 2);
      response.complete(http.Response('{}', 200));
      await tester.pumpAndSettle();
      expect(model.unreadNotificationCount, 0);
      expect(model.notifications.every((item) => item.readAt != null), isTrue);
      final unread = find.byKey(const ValueKey('notifications-filter-unread'));
      await tester.ensureVisible(unread);
      await tester.tap(unread);
      await tester.pumpAndSettle();
      expect(find.text(_t(locale, 'notifications-no-matches')), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      model.dispose();
      api.dispose();
    });

    testWidgets('notification previews open full content in $locale',
        (tester) async {
      _phone(tester);
      final api = _api();
      final body =
          List.filled(12, 'Detailed feedback remains readable.').join(' ');
      final model = _model(api)
        ..notifications = [
          AppNotification(
              id: 'detail',
              type: 'PRACTICE_READY',
              title: 'Full feedback',
              body: body,
              readAt: DateTime.now(),
              createdAt: DateTime.now())
        ];
      await tester.pumpWidget(
          _app(NotificationsSheet(viewModel: model), locale: locale));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Full feedback'));
      await tester.pumpAndSettle();
      expect(find.byType(UefNoticeDialog), findsOneWidget);
      expect(find.widgetWithText(SelectableText, body), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.tap(find.text(_t(locale, 'common-close')));
      await tester.pumpAndSettle();
      expect(find.byType(UefNoticeDialog), findsNothing);
      await tester.pumpWidget(const SizedBox.shrink());
      model.dispose();
      api.dispose();
    });

    testWidgets(
        'notification dates remain grouped for unordered feeds in $locale',
        (tester) async {
      _phone(tester);
      final api = _api();
      final now = DateTime.now();
      final today = DateTime(now.year, now.month, now.day);
      final yesterday = today.subtract(const Duration(days: 1));
      final model = _model(api)
        ..notifications = [
          for (final (id, date) in [
            ('old', yesterday),
            ('new', today),
            ('old2', yesterday)
          ])
            AppNotification(
                id: id,
                type: 'PRACTICE_READY',
                title: id,
                body: id,
                readAt: now,
                createdAt: date),
        ];
      await tester.pumpWidget(
          _app(NotificationsSheet(viewModel: model), locale: locale));
      await tester.pumpAndSettle();
      final notificationList = find.byType(Scrollable).last;
      await tester.scrollUntilVisible(find.text('old2').first, 100,
          scrollable: notificationList);
      await tester.pumpAndSettle();
      expect(
          find.descendant(
              of: find.byWidgetPredicate((widget) =>
                  widget is Semantics && widget.properties.header == true),
              matching: find.text(locale == 'vi' ? 'Hôm qua' : 'Yesterday')),
          findsOneWidget);
      expect(model.notifications.first.id, 'old',
          reason: 'Presentation must not mutate feed state');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      model.dispose();
      api.dispose();
    });

    testWidgets('conversation content and composer fit large text in $locale',
        (tester) async {
      _phone(tester);
      final api = ApiClient(
          baseUrl: 'https://mobile.test/api/v1',
          client: MockClient((request) async {
            return http.Response(
                jsonEncode(request.url.path.endsWith('/messages')
                    ? [
                        for (final sender in ['recruiter-1', 'learner-1'])
                          {
                            'id': 'message-$sender',
                            'senderId': sender,
                            'sender': {
                              'displayName': sender == 'learner-1'
                                  ? 'Minh Anh'
                                  : 'UEF Careers'
                            },
                            'body':
                                'Thank you for the interview invitation. I look forward to meeting your team.',
                            'createdAt': '2026-12-27T02:00:00Z',
                            'readAt': null,
                          }
                      ]
                    : {}),
                200,
                headers: {'content-type': 'application/json'});
          }));
      final model = _model(api);
      await tester.pumpWidget(_app(
          ConversationPage(viewModel: model, conversation: _conversation()),
          locale: locale,
          reduced: true));
      await tester.pumpAndSettle();
      expect(model.activeMessages.length, 2);
      expect(tester.takeException(), isNull);
      await tester.enterText(find.byType(TextField), 'My draft');
      await tester.pumpAndSettle();
      final send = find.byType(FilledButton);
      expect(tester.getSize(send), const Size(48, 48));
      expect(tester.widget<FilledButton>(send).onPressed, isNotNull);
      expect(find.text('My draft'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      model.dispose();
      api.dispose();
    });

    testWidgets('device fallback remains usable at 200% text in $locale',
        (tester) async {
      _phone(tester);
      const channel = MethodChannel('plugins.flutter.io/camera');
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel,
              (call) async => call.method == 'availableCameras' ? [] : null);
      addTearDown(() => TestDefaultBinaryMessengerBinding
          .instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, null));
      PracticeDeviceCheckResult? result;
      await tester.pumpWidget(_app(
          Builder(
              builder: (context) => TextButton(
                  onPressed: () async => result = await Navigator.of(context)
                      .push<PracticeDeviceCheckResult>(MaterialPageRoute(
                          builder: (_) => const PracticeDeviceCheckPage())),
                  child: const Text('Open device check'))),
          locale: locale));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Open device check'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      final microphone =
          find.text(_t(locale, 'practice-device-test-microphone'));
      await tester.scrollUntilVisible(microphone, 180,
          scrollable: find.byType(Scrollable).last);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      final next = find.text(_t(locale, 'practice-device-text-only'));
      expect(next, findsOneWidget);
      await tester.tap(next);
      await tester.pumpAndSettle();
      expect(result, PracticeDeviceCheckResult.ready);
      expect(find.text('Open device check'), findsOneWidget);
    });

    testWidgets(
        'practice settings return the selected configuration in $locale',
        (tester) async {
      _phone(tester);
      PracticeConfig? selected;
      await tester.pumpWidget(_app(
          Builder(
              builder: (context) => TextButton(
                  onPressed: () async => selected = await Navigator.of(context)
                      .push<PracticeConfig>(MaterialPageRoute(
                          builder: (_) => PracticeSetupSheet(
                              document: DocumentStatus(
                                  id: 'cv-1',
                                  filename: 'CV.pdf',
                                  status: 'READY',
                                  kind: 'CV')))),
                  child: const Text('Open setup'))),
          locale: locale));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Open setup'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.scrollUntilVisible(find.text('8'), 200,
          scrollable: find.byType(Scrollable).last);
      await Scrollable.ensureVisible(tester.element(find.text('8')),
          alignment: .35);
      await tester.pumpAndSettle();
      await tester.tap(find.text('8'));
      await tester.pumpAndSettle();
      final continueButton = find.descendant(
          of: find.byType(PracticeSetupSheet),
          matching: find.byWidgetPredicate((widget) => widget is FilledButton));
      expect(tester.widget<FilledButton>(continueButton).onPressed, isNotNull);
      expect(tester.takeException(), isNull);
      await tester.tap(continueButton);
      await tester.pumpAndSettle();
      expect(selected?.questionCount, 8);
      expect(selected?.documentKind, 'CV');
      expect(selected?.durationSeconds, 900);
      expect(selected?.language, 'vi');
    });

    testWidgets(
        'auth mode transition preserves email and fits large text in $locale',
        (tester) async {
      _phone(tester);
      final api = _api();
      final model = AuthViewModel(api: api, store: const TokenStore());
      await tester
          .pumpWidget(_app(LoginPage(viewModel: model), locale: locale));
      await tester.pumpAndSettle();
      expect(find.text(_t(locale, 'auth-password-minimum')), findsNothing);
      await tester.ensureVisible(find.byType(FilledButton));
      await tester.pumpAndSettle();
      await tester.tap(find.byType(FilledButton));
      await tester.pumpAndSettle();
      expect(find.text(_t(locale, 'auth-password-minimum')), findsOneWidget);
      await tester.enterText(
          find.byType(TextFormField).first, 'learner@example.test');
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
          find.text(_t(locale, 'auth-create-account')).first, -200,
          scrollable: find.byType(Scrollable).first);
      await tester.tap(find.text(_t(locale, 'auth-create-account')).first);
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.byType(Form), 200,
          scrollable: find.byType(Scrollable).first);
      expect(find.byType(TextFormField), findsNWidgets(4));
      expect(
          tester
              .widget<TextFormField>(find.byType(TextFormField).at(1))
              .controller!
              .text,
          'learner@example.test');
      await tester.scrollUntilVisible(
          find.text(_t(locale, 'auth-sign-in')).first, -200,
          scrollable: find.byType(Scrollable).first);
      await tester.tap(find.text(_t(locale, 'auth-sign-in')).first);
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(find.byType(Form), 200,
          scrollable: find.byType(Scrollable).first);
      expect(
          tester
              .widget<TextFormField>(find.byType(TextFormField).first)
              .controller!
              .text,
          'learner@example.test');
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      model.dispose();
      api.dispose();
    });
  }
}

void _phone(WidgetTester tester) {
  tester.view.physicalSize = const Size(320, 700);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

String _t(String locale, String key) =>
    AppLocalizations(Locale(locale), const {}).t(key);
Widget _app(Widget child, {String locale = 'en', bool reduced = false}) =>
    MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      locale: Locale(locale),
      supportedLocales: const [Locale('vi'), Locale('en')],
      localizationsDelegates: const [
        _Localizations(),
        ...GlobalMaterialLocalizations.delegates
      ],
      builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(
              textScaler: TextScaler.linear(2), disableAnimations: reduced),
          child: child!),
      home: Scaffold(body: child),
    );

class _Localizations extends LocalizationsDelegate<AppLocalizations> {
  const _Localizations();
  @override
  bool isSupported(Locale locale) => true;
  @override
  Future<AppLocalizations> load(Locale locale) async =>
      AppLocalizations(locale, const {});
  @override
  bool shouldReload(_Localizations old) => false;
}

ApiClient _api() => ApiClient(
    baseUrl: 'https://mobile.test/api/v1',
    client: MockClient((_) async => http.Response('[]', 200,
        headers: {'content-type': 'application/json'})));
LearnerViewModel _model(ApiClient api) => LearnerViewModel(
    api: api,
    session: Session(
        accessToken: 'test-access',
        refreshToken: 'test-refresh',
        user: const {'id': 'learner-1'}))
  ..opportunitiesLoading = false
  ..conversationsLoading = false
  ..notificationsLoading = false;
Opportunity _job() => Opportunity.fromJson({
      'id': 'job-1',
      'title': 'Flutter internship',
      'description': 'Build mobile products',
      'location': 'Ho Chi Minh City, Vietnam',
      'workplace': 'Hybrid',
      'requiredSkills': ['Flutter', 'Dart', 'Mobile application development'],
      'preferredSkills': [],
      'publishedAt': null,
      'organization': {
        'id': 'org-1',
        'name': 'UEF Careers',
        'status': 'VERIFIED'
      },
    });
Conversation _conversation() => Conversation(
    id: 'thread-1',
    type: 'APPLICATION',
    applicationId: 'application-1',
    opportunityTitle: 'Flutter internship',
    participants: [
      ConversationParticipant(userId: 'recruiter-1', displayName: 'UEF Careers')
    ],
    preview: MessagePreview(
        senderId: 'recruiter-1',
        body: 'We would like to invite you to an interview.',
        createdAt: DateTime(2026, 12, 27)));
AppNotification _notification(String id, String type) => AppNotification(
    id: id,
    type: type,
    title: type == 'MESSAGE'
        ? 'Interview invitation'
        : 'Practice results are ready',
    body: 'Open your workspace to review the next steps and feedback.',
    readAt: null,
    createdAt: DateTime(2026, 12, 27));
