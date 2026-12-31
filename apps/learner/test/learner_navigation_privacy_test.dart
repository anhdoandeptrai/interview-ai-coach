import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:interview_learner/core/api/api_client.dart';
import 'package:interview_learner/core/i18n/app_localizations.dart';
import 'package:interview_learner/viewmodels/learner_view_model.dart';
import 'package:interview_learner/views/learner/home_dashboard_tab.dart';
import 'package:interview_learner/views/learner/inbox_tab.dart';
import 'package:interview_learner/views/learner/learner_home_page.dart';
import 'package:interview_learner/views/learner/opportunities_tab.dart';
import 'package:interview_learner/views/learner/practice_tab.dart';
import 'package:interview_learner/views/learner/profile_tab.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('learner navigation opens all five main sections',
      (tester) async {
    final client = MockClient((request) async {
      if (request.url.path.endsWith('/realtime/ticket')) {
        return _jsonResponse({'events': <Object>[], 'cursor': 0}, 401);
      }
      if (request.url.path.endsWith('/notifications')) {
        return _jsonResponse({'items': <Object>[], 'unreadCount': 0}, 200);
      }
      return _jsonResponse([], 200);
    });
    final api =
        ApiClient(baseUrl: 'https://mobile.test/api/v1', client: client);

    await tester.pumpWidget(_app(LearnerHomePage(
      api: api,
      session: _session(),
      profile: _profile(),
      settings: _settings(),
      onLocaleChanged: (_) {},
      onSignOut: () async {},
    )));
    await tester.pumpAndSettle();
    Finder navigationItem(String label) => find.descendant(
          of: find.byType(AppNavigationBar),
          matching: find.text(label),
        );

    expect(find.text('Welcome, Demo'), findsOneWidget);
    await tester.tap(navigationItem('Practice'));
    await tester.pumpAndSettle();
    expect(find.text('Practice workspace'), findsOneWidget);

    await tester.tap(navigationItem('Jobs'));
    await tester.pumpAndSettle();
    expect(find.text('Opportunities for you'), findsOneWidget);

    await tester.tap(navigationItem('Inbox'));
    await tester.pumpAndSettle();
    expect(find.byType(InboxTab), findsOneWidget);
    expect(
        find.widgetWithIcon(TextField, Icons.search_rounded), findsOneWidget);

    await tester.tap(navigationItem('Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Personal information'), findsOneWidget);

    await tester.tap(navigationItem('Home'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome, Demo'), findsOneWidget);

    api.dispose();
  });

  testWidgets('practice start opens setup before starting a session',
      (tester) async {
    final client = MockClient((_) async => _jsonResponse([], 200));
    final api =
        ApiClient(baseUrl: 'https://mobile.test/api/v1', client: client);
    final document = DocumentStatus(
      id: 'cv-1',
      filename: 'Resume.pdf',
      status: 'READY',
    );
    final viewModel = LearnerViewModel(api: api, session: _session())
      ..documentsLoading = false
      ..document = document
      ..cvDocuments = [document];
    PracticeMode? startedMode;

    await tester.pumpWidget(_app(PracticeTab(
      viewModel: viewModel,
      onOpenNotifications: () async {},
      unreadNotificationCount: 0,
      initials: 'DL',
      onOpenProfile: () {},
      onStartPractice: (config) async => startedMode = config.mode,
      onUploadDocument: (_) async {},
      onDeleteDocument: (_) async {},
      onOpenResult: (_) async {},
    )));
    await tester.pumpAndSettle();

    expect(find.text('Practice workspace'), findsOneWidget);
    expect(find.text('Your practice progress'), findsNothing);
    expect(find.text('Practice setup'), findsNothing);
    await tester.tap(find.text('Start practice'));
    await tester.pumpAndSettle();
    expect(find.text('Practice setup'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Number of questions'), 240,
        scrollable: find.byType(Scrollable).last);
    expect(find.text('Number of questions'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Session length'),
      240,
      scrollable: find.byType(Scrollable).last,
    );
    expect(find.text('Session length'), findsOneWidget);
    expect(startedMode, isNull);

    viewModel.dispose();
    api.dispose();
    client.close();
  });

  testWidgets('home opens the full leaderboard', (tester) async {
    final client = MockClient((_) async => _jsonResponse([], 200));
    final api =
        ApiClient(baseUrl: 'https://mobile.test/api/v1', client: client);
    final viewModel = LearnerViewModel(api: api, session: _session())
      ..historyLoading = false
      ..opportunitiesLoading = false
      ..leaderboardLoading = false
      ..publicLeaderboard = [
        PublicLeaderboardEntry(
          rank: 1,
          id: 'learner-top',
          displayName: 'Top Candidate',
          averageScore: 91,
          completedSessions: 4,
        ),
      ];
    var openedLeaderboard = false;

    await tester.pumpWidget(_app(HomeDashboardTab(
      viewModel: viewModel,
      profile: _profile(),
      onInterview: () async {},
      onResume: () async {},
      onJobs: () {},
      onLeaderboard: () => openedLeaderboard = true,
      onLearner: (_) {},
    )));
    await tester.pumpAndSettle();
    expect(find.text('Quick practice'), findsNothing);
    expect(find.text('Presentation practice'), findsNothing);

    await tester.scrollUntilVisible(find.text('Top Candidate'), 250);
    expect(find.text('Top Candidate'), findsOneWidget);
    await tester.ensureVisible(find.text('View top 50 →'));
    await tester.tap(find.text('View top 50 →'));
    expect(openedLeaderboard, isTrue);

    viewModel.dispose();
    api.dispose();
    client.close();
  });

  testWidgets('opportunities search updates visible job results',
      (tester) async {
    final paths = <String>[];
    final client = MockClient((request) async {
      paths.add(request.url.path + request.url.query);
      final query = request.url.queryParameters['search']?.toLowerCase() ?? '';
      final jobs = [
        _jobJson('flutter', 'Flutter Engineer', 'Flutter and Dart products'),
        _jobJson(
            'design', 'Product Designer', 'Design research and prototypes'),
      ].where((job) =>
          query.isEmpty ||
          '${job['title']} ${job['description']}'
              .toLowerCase()
              .contains(query));
      return _jsonResponse(jobs.toList(), 200);
    });
    final api =
        ApiClient(baseUrl: 'https://mobile.test/api/v1', client: client);
    final viewModel = LearnerViewModel(api: api, session: _session())
      ..opportunitiesLoading = false
      ..opportunities = [
        Opportunity.fromJson(_jobJson(
            'flutter', 'Flutter Engineer', 'Flutter and Dart products')),
        Opportunity.fromJson(_jobJson(
            'design', 'Product Designer', 'Design research and prototypes')),
      ];

    await tester.pumpWidget(_app(AnimatedBuilder(
      animation: viewModel,
      builder: (context, _) => OpportunitiesTab(
        viewModel: viewModel,
        onPracticeReady: () async {},
        onStartPractice: () async {},
        onOpenNotifications: () async {},
        unreadNotificationCount: 0,
        initials: 'DL',
        onOpenProfile: () {},
      ),
    )));
    await tester.pumpAndSettle();
    expect(find.text('Flutter Engineer'), findsOneWidget);
    expect(find.text('Product Designer'), findsOneWidget);

    await tester.enterText(find.byType(TextField).first, 'flutter');
    await tester.pumpAndSettle();
    expect(find.text('Flutter Engineer'), findsOneWidget);
    expect(find.text('Product Designer'), findsNothing);
    expect(paths, contains(contains('search=flutter')));

    viewModel.dispose();
    api.dispose();
    client.close();
  });

  testWidgets('profile saves edits and sends a privacy revocation',
      (tester) async {
    String? savedName;
    final privacyChanges = <String, bool>{};
    await tester.pumpWidget(_app(ProfileTab(
      profile: _profile(),
      settings: _settings(),
      cvDocuments: const [],
      uploadingCv: false,
      onUploadCv: () async {},
      onUpdatePrivacy: (field, value) async => privacyChanges[field] = value,
      onUpdateProfile: (
          {required displayName, required phone, required bio}) async {
        savedName = displayName;
      },
      onLocaleChanged: (_) {},
      onSignOut: () async {},
    )));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Personal information'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'Updated Learner');
    await tester.ensureVisible(find.text('Save profile'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save profile'));
    await tester.pumpAndSettle();
    expect(savedName, 'Updated Learner');
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();

    await tester.pageBack();
    await tester.pumpAndSettle();
    final privacySection = find.byKey(const ValueKey('profile-privacy'));
    await tester.scrollUntilVisible(privacySection, 240,
        scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(privacySection);
    await tester.pumpAndSettle();
    final emailSetting = find.text('Show my email publicly');
    await tester.ensureVisible(emailSetting);
    await tester.pumpAndSettle();
    expect(emailSetting, findsOneWidget);
    await tester.tap(emailSetting);
    await tester.pumpAndSettle();
    expect(privacyChanges['email'], isFalse);
  });
}

Widget _app(Widget child) => MaterialApp(
      locale: const Locale('en'),
      supportedLocales: const [Locale('en'), Locale('vi')],
      localizationsDelegates: const [
        _TestLocalizationsDelegate(),
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: AppTheme.light(),
      home: Scaffold(body: child),
    );

class _TestLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _TestLocalizationsDelegate();

  static const entries = <String, String>{
    'nav-practice': 'Practice',
    'nav-jobs': 'Jobs',
    'nav-home': 'Home',
    'nav-inbox': 'Inbox',
    'nav-profile': 'Profile',
    'home-greeting': 'Welcome, {name}',
    'practice-flow-title': 'Practice workspace',
    'inbox-dock-hint': 'Messages with candidates',
    'common-see-all': 'See all',
    'home-ranking-warming-up': 'Your ranking is warming up',
    'home-ranking-hint': 'Complete a practice session to appear here.',
    'jobs-page-title': 'Opportunities for you',
    'jobs-page-description': 'Explore roles that fit your profile.',
    'jobs-search-placeholder': 'Search jobs',
    'common-filter': 'Filter',
    'jobs-filter-all': 'All',
    'jobs-filter-marketing': 'Marketing',
    'jobs-filter-technology': 'Technology',
    'jobs-filter-business': 'Business',
    'jobs-matches-title': 'Roles matching your CV',
    'jobs-ai-analysis': 'AI matching',
    'jobs-empty-title': 'No opportunities yet',
    'jobs-empty-message': 'Try changing your search.',
    'profile-personal-info': 'Personal information',
    'profile-display-name': 'Display name',
    'profile-phone-number': 'Phone number',
    'profile-short-bio': 'About you',
    'profile-save': 'Save profile',
    'language-title': 'Language',
    'language-description': 'Choose your language.',
    'profile-public-title': 'Public profile',
    'profile-public-description': 'Choose what recruiters can see.',
    'profile-show-email': 'Show my email publicly',
    'profile-show-email-hint': 'Let recruiters see your email.',
    'profile-show-bio': 'Show my bio publicly',
    'profile-show-cv': 'Show my CV publicly',
    'profile-show-cv-hint': 'Let recruiters review your CV.',
    'profile-accept-messages': 'Accept recruiter messages',
    'profile-accept-messages-hint': 'Allow recruiters to contact you.',
    'profile-research-consent': 'Share de-identified practice data',
    'profile-research-consent-hint': 'You can withdraw consent anytime.',
    'profile-personal-cv': 'My CV',
    'profile-upload-cv': 'Upload CV',
    'profile-practice-target': 'Practice target',
    'live-camera-save-answer': 'Save answer',
  };

  @override
  bool isSupported(Locale locale) => true;

  @override
  Future<AppLocalizations> load(Locale locale) async =>
      AppLocalizations(locale, entries);

  @override
  bool shouldReload(_TestLocalizationsDelegate old) => false;
}

Session _session() => Session(
      accessToken: 'test-access',
      refreshToken: 'test-refresh',
      user: const {'id': 'learner-1'},
    );

UserProfile _profile() => UserProfile(
      id: 'learner-1',
      email: 'learner@example.test',
      displayName: 'Demo Learner',
      roles: const ['LEARNER'],
    );

UserSettings _settings() => UserSettings(
      theme: 'system',
      notificationsEnabled: true,
      defaultDurationSeconds: 900,
      publicEmail: true,
      publicBio: true,
      publicCv: true,
      allowRecruiterMessages: true,
      researchDataConsent: false,
      researchConsentVersion: null,
      researchConsentedAt: null,
      geminiTextConsent: false,
      geminiTextConsentVersion: null,
      geminiTextConsentedAt: null,
      facialScoringConsent: false,
      facialScoringConsentVersion: null,
      facialScoringConsentedAt: null,
    );

Map<String, dynamic> _jobJson(String id, String title, String description) => {
      'id': id,
      'title': title,
      'description': description,
      'location': 'Ho Chi Minh City',
      'workplace': 'Hybrid',
      'requiredSkills': ['Flutter'],
      'preferredSkills': ['Dart'],
      'publishedAt': null,
      'organization': {'id': 'org-1', 'name': 'Test Org', 'status': 'VERIFIED'},
    };

http.Response _jsonResponse(Object value, int statusCode) => http.Response(
      jsonEncode(value),
      statusCode,
      headers: const {'content-type': 'application/json'},
    );
