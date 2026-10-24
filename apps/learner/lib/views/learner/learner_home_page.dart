import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../core/notifications/push_notification_service.dart';
import '../../viewmodels/learner_view_model.dart';
import 'home_tab.dart';
import 'home_dashboard_tab.dart';
import 'leaderboard_page.dart';
import 'practice_tab.dart';
import 'practice_camera_page.dart';
import 'practice_device_check_page.dart';
import 'practice_result_page.dart';
import 'practice_setup_sheet.dart';
import 'profile_tab.dart';
import 'opportunities_tab.dart';
import 'inbox_tab.dart';
import 'notifications_sheet.dart';

class LearnerHomePage extends StatefulWidget {
  const LearnerHomePage({
    required this.api,
    required this.session,
    required this.profile,
    required this.settings,
    required this.onLocaleChanged,
    required this.onSignOut,
    super.key,
  });

  final ApiClient api;
  final Session session;
  final UserProfile profile;
  final UserSettings settings;
  final ValueChanged<Locale> onLocaleChanged;
  final Future<void> Function() onSignOut;

  @override
  State<LearnerHomePage> createState() => _LearnerHomePageState();
}

class _LearnerHomePageState extends State<LearnerHomePage> {
  late final LearnerViewModel _viewModel;
  late UserProfile _profile;
  late UserSettings _settings;
  int _selectedTab = 0;
  bool _appPaused = false;
  bool _syncInFlight = false;
  late final AppLifecycleListener _lifecycleListener;
  late final StreamSubscription<void> _pushForegroundSubscription;
  late final StreamSubscription<Map<String, dynamic>> _pushOpenedSubscription;
  bool _startingPractice = false;
  bool _openingPracticeRoom = false;

  @override
  void initState() {
    super.initState();
    unawaited(_clearLegacyPracticeSetupCache());
    _profile = widget.profile;
    _settings = widget.settings;
    _viewModel = LearnerViewModel(api: widget.api, session: widget.session)
      ..initialize();
    final pushNotifications = PushNotificationService.instance;
    _pushForegroundSubscription = pushNotifications.onForegroundMessage.listen(
      (_) => unawaited(_viewModel.loadNotifications()),
    );
    _pushOpenedSubscription = pushNotifications.onOpenedMessage.listen(
      (data) => unawaited(_handlePushOpen(data)),
    );
    unawaited(_registerPushNotifications());
    _lifecycleListener = AppLifecycleListener(
      onPause: () {
        _appPaused = true;
      },
      onResume: () {
        _appPaused = false;
        unawaited(_refreshActiveTab());
      },
    );
  }

  Future<void> _clearLegacyPracticeSetupCache() async {
    final userId = widget.session.user['id'] as String? ?? 'learner';
    try {
      await const FlutterSecureStorage().delete(key: 'practice.setup.$userId');
    } catch (_) {
      // Secure storage may be unavailable in tests or unsupported environments.
    }
  }

  Future<void> _registerPushNotifications() async {
    final push = PushNotificationService.instance;
    await push.initialize();
    final initialMessage = push.takeInitialMessage();
    if (initialMessage != null) unawaited(_handlePushOpen(initialMessage));
    await push.registerForUser(
      api: widget.api,
      accessToken: widget.session.accessToken,
      notificationsEnabled: _settings.notificationsEnabled,
    );
  }

  Future<void> _handlePushOpen(Map<String, dynamic> data) async {
    if (!mounted) return;
    final type = data['type']?.toString();
    final conversationId = data['conversationId']?.toString();
    if (type == 'MESSAGE' &&
        conversationId != null &&
        conversationId.isNotEmpty) {
      await _openConversationFromNotification(conversationId);
      return;
    }
    await _openNotifications();
  }

  Future<void> _signOut() async {
    await PushNotificationService.instance.unregisterForUser();
    await widget.onSignOut();
  }

  Future<void> _refreshActiveTab() async {
    if (!mounted || _syncInFlight || _appPaused) return;
    _syncInFlight = true;
    try {
      final tasks = <Future<void>>[_viewModel.loadNotifications()];
      switch (_selectedTab) {
        case 0:
          tasks.addAll([
            _viewModel.loadHistory(),
            _viewModel.loadPublicLeaderboard(),
            _viewModel.loadOpportunities(),
            _viewModel.loadApplications(),
          ]);
          break;
        case 1:
          tasks.addAll([_viewModel.loadHistory(), _viewModel.loadDocuments()]);
          break;
        case 2:
          tasks.addAll(
              [_viewModel.loadOpportunities(), _viewModel.loadApplications()]);
          break;
        case 3:
          tasks.add(_viewModel.loadConversations());
          await Future.wait(tasks);
          if (!mounted) return;
          await _viewModel.refreshActiveMessages();
          return;
        case 4:
          tasks.add(_viewModel.loadDocuments());
          break;
      }
      await Future.wait(tasks);
    } finally {
      _syncInFlight = false;
    }
  }

  Future<void> _updatePrivacy(String field, bool value) async {
    final next = await widget.api.updateSettings(
      widget.session.accessToken,
      publicEmail: field == 'email' ? value : null,
      publicBio: field == 'bio' ? value : null,
      publicCv: field == 'cv' ? value : null,
      allowRecruiterMessages: field == 'messages' ? value : null,
      researchDataConsent: field == 'research' ? value : null,
      geminiTextConsent: field == 'gemini-text' ? value : null,
      facialScoringConsent: field == 'facial-scoring' ? value : null,
    );
    if (mounted) setState(() => _settings = next);
  }

  Future<void> _updateProfile({
    required String displayName,
    required String phone,
    required String bio,
  }) async {
    final next = await widget.api.updateProfile(
      widget.session.accessToken,
      displayName: displayName.trim(),
      phone: phone.trim().isEmpty ? null : phone.trim(),
      bio: bio.trim(),
    );
    if (mounted) setState(() => _profile = next);
  }

  Future<void> _deleteDocument(DocumentStatus document) async {
    final l10n = AppLocalizations.of(context);
    final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: Text(l10n.t('document-delete-title')),
            content: Text(l10n.t('document-delete-confirm', {
              'filename': document.filename,
            })),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext, false),
                child: Text(l10n.t('common-cancel')),
              ),
              FilledButton.tonal(
                onPressed: () => Navigator.pop(dialogContext, true),
                child: Text(l10n.t('common-delete')),
              ),
            ],
          ),
        ) ??
        false;
    if (!confirmed) return;
    try {
      await _viewModel.deletePracticeDocument(document.id);
    } catch (error) {
      await _showError(error.toString());
    }
  }

  Future<void> _showError(String message) async {
    if (!mounted) return;
    final l10n = AppLocalizations.of(context);
    await showUefNoticeDialog(
      context,
      title: l10n.t('common-error'),
      message: l10n.errorMessage(message),
      actionLabel: l10n.t('common-close'),
      tone: UefNoticeTone.error,
    );
  }

  Future<void> _configureAndGenerate({
    PracticeMode mode = PracticeMode.interview,
    int? questionCount,
    int? durationSeconds,
    PracticeConfig? initialConfig,
  }) async {
    if (_startingPractice) return;
    final l10n = AppLocalizations.of(context);
    _startingPractice = true;
    try {
      final appLanguage = Localizations.localeOf(context).languageCode;
      final practiceLanguage = appLanguage == 'en' ? 'en' : 'vi';
      final kind = mode == PracticeMode.presentation ? 'PRESENTATION' : 'CV';
      var document = kind == 'PRESENTATION'
          ? _viewModel.presentationDocument
          : _viewModel.document;
      if (document?.status != 'READY') {
        await _viewModel.uploadPracticeDocument(kind: kind);
        document = kind == 'PRESENTATION'
            ? _viewModel.presentationDocument
            : _viewModel.document;
      }
      if (document == null || document.status != 'READY') {
        if (!mounted) return;
        if (_viewModel.error != null) {
          await _showError(_viewModel.error!);
        }
        return;
      }
      if (!mounted) return;
      final selectedDocument = document;
      Future<PracticeConfig?> showSetup({PracticeConfig? previous}) {
        final setupDocument = previous?.mode == PracticeMode.presentation
            ? (_viewModel.presentationDocument ?? selectedDocument)
            : (_viewModel.document ?? selectedDocument);
        return Navigator.of(context).push<PracticeConfig>(
          MaterialPageRoute(
            builder: (_) => PracticeSetupSheet(
              document: setupDocument,
              interviewDocument: _viewModel.document,
              presentationDocument: _viewModel.presentationDocument,
              initialMode: previous?.mode ?? mode,
              initialLanguage: previous?.language ?? practiceLanguage,
              initialQuestionCount:
                  previous?.questionCount ?? questionCount ?? 5,
              initialDurationSeconds:
                  previous?.durationSeconds ?? durationSeconds ?? 900,
            ),
          ),
        );
      }

      var config = await showSetup(previous: initialConfig);
      if (config == null || !mounted) return;
      while (mounted) {
        final deviceResult =
            await Navigator.of(context).push<PracticeDeviceCheckResult>(
          MaterialPageRoute(builder: (_) => const PracticeDeviceCheckPage()),
        );
        if (!mounted) return;
        if (deviceResult == PracticeDeviceCheckResult.ready) break;
        if (deviceResult != PracticeDeviceCheckResult.backToSetup) return;
        config = await showSetup(previous: config);
        if (config == null || !mounted) return;
      }
      if (config == null) return;
      final configuredDocument = config.documentKind == 'PRESENTATION'
          ? _viewModel.presentationDocument
          : _viewModel.document;
      if (configuredDocument == null || configuredDocument.status != 'READY') {
        await showUefNoticeDialog(
          context,
          title: l10n.t('common-error'),
          message: l10n.t('practice-document-not-ready'),
          actionLabel: l10n.t('common-close'),
          tone: UefNoticeTone.error,
        );
        return;
      }
      final processingNavigator = Navigator.of(context, rootNavigator: true);
      final processingRoute = DialogRoute<void>(
        context: context,
        barrierDismissible: false,
        builder: (_) => PopScope<void>(
          canPop: false,
          child: _PracticeProcessingDialog(viewModel: _viewModel),
        ),
      );
      final processing = processingNavigator.push<void>(processingRoute);
      try {
        _viewModel.clearError(notify: false);
        await _viewModel.generatePractice(configuredDocument.filename,
            config: config);
      } finally {
        if (processingRoute.isActive) {
          processingNavigator.removeRoute(processingRoute);
        }
        await processing;
      }
      if (!mounted) return;
      if (_viewModel.practiceSession != null) {
        // The camera/result routes can stay open until the user leaves them.
        // Release the creation guard before that wait so the result screen can
        // start a second session without silently ignoring the action.
        _startingPractice = false;
        await _openCameraRoom(skipDeviceCheck: true);
      } else if (_viewModel.error != null) {
        await _showError(_viewModel.error!);
      }
    } catch (exception) {
      await _showError(exception.toString());
    } finally {
      _startingPractice = false;
    }
  }

  Future<void> _openCameraRoom({bool skipDeviceCheck = false}) async {
    if (_openingPracticeRoom) return;
    final l10n = AppLocalizations.of(context);
    final session = _viewModel.practiceSession;
    if (session == null) return;
    if (session.status == 'COMPLETED') {
      await _openPracticeResult(session);
      return;
    }
    if (session.status != 'IN_PROGRESS' ||
        session.questionSet.questions.isEmpty) {
      await showUefNoticeDialog(
        context,
        title: l10n.t('common-error'),
        message: l10n.t('practice-session-not-ready'),
        actionLabel: l10n.t('common-close'),
        tone: UefNoticeTone.error,
      );
      return;
    }
    _openingPracticeRoom = true;
    try {
      if (!skipDeviceCheck) {
        final devicesReady =
            await Navigator.of(context).push<PracticeDeviceCheckResult>(
          MaterialPageRoute(
            builder: (_) => const PracticeDeviceCheckPage(),
          ),
        );
        if (!mounted) return;
        if (devicesReady == PracticeDeviceCheckResult.backToSetup) {
          _openingPracticeRoom = false;
          final previousMode = session.questionSet.mode == 'PRESENTATION'
              ? PracticeMode.presentation
              : PracticeMode.interview;
          await _configureAndGenerate(
            mode: previousMode,
            initialConfig: PracticeConfig(
              mode: previousMode,
              documentKind: previousMode == PracticeMode.presentation
                  ? 'PRESENTATION'
                  : 'CV',
              questionCount: session.questionSet.questions.length,
              durationSeconds: session.questionSet.durationSeconds,
              language: session.questionSet.language,
            ),
          );
          return;
        }
        if (devicesReady != PracticeDeviceCheckResult.ready) {
          return;
        }
      }
      _viewModel.preparePracticeResume();
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => PracticeCameraPage(
            session: session,
            onSaveAnswer: _viewModel.saveAnswer,
            onSubmitCoachingSummary: _viewModel.submitCoachingSummary,
            onCompletePractice: _viewModel.completePractice,
          ),
        ),
      );
      if (!mounted) return;
      await _viewModel.loadHistory();
      await _viewModel.refreshPracticeStatus();
      if (!mounted) return;
      final completed = _viewModel.practiceSession;
      if (completed?.status == 'COMPLETED') {
        _openingPracticeRoom = false;
        await _openPracticeResult(completed!);
      }
    } finally {
      _openingPracticeRoom = false;
    }
  }

  Future<void> _openPracticeResult(PracticeSession session) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => PracticeResultPage(
          viewModel: _viewModel,
          session: session,
          onStartAnotherPractice: () => _configureAndGenerate(
            mode: session.questionSet.mode == 'PRESENTATION'
                ? PracticeMode.presentation
                : PracticeMode.interview,
          ),
        ),
      ),
    );
    if (mounted) setState(() => _selectedTab = 1);
  }

  Future<void> _openNotifications() async {
    await _viewModel.loadNotifications();
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (_) => Dialog(
        clipBehavior: Clip.antiAlias,
        child: SizedBox(
          width: 560,
          height: MediaQuery.sizeOf(context).height * .78,
          child: NotificationsSheet(
            viewModel: _viewModel,
            onOpenConversation: _openConversationFromNotification,
            onOpenJobs: () {
              if (mounted) setState(() => _selectedTab = 2);
            },
          ),
        ),
      ),
    );
  }

  Future<void> _openConversationFromNotification(String conversationId) async {
    await _viewModel.loadConversations();
    Conversation? conversation;
    for (final item in _viewModel.conversations) {
      if (item.id == conversationId) {
        conversation = item;
        break;
      }
    }
    if (!mounted || conversation == null) return;
    setState(() => _selectedTab = 3);
    await Navigator.of(context).push<void>(MaterialPageRoute(
      builder: (_) => ConversationPage(
        viewModel: _viewModel,
        conversation: conversation!,
      ),
    ));
    if (mounted) await _viewModel.loadConversations();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _viewModel,
        builder: (context, _) => Scaffold(
          extendBody: true,
          appBar: _selectedTab == 0
              ? AppBar(
                  toolbarHeight: 64,
                  automaticallyImplyLeading: false,
                  titleSpacing: 16,
                  elevation: 0,
                  scrolledUnderElevation: 0,
                  surfaceTintColor: Colors.transparent,
                  backgroundColor: Theme.of(context).scaffoldBackgroundColor,
                  title: AppHeader(
                    initials: _initials(_profile.displayName),
                    onOpenNotifications: _openNotifications,
                    unreadNotificationCount: _viewModel.unreadNotificationCount,
                    onOpenProfile: () => setState(() => _selectedTab = 4),
                  ),
                )
              : null,
          body: IndexedStack(
            index: _selectedTab,
            children: [
              HomeDashboardTab(
                viewModel: _viewModel,
                profile: _profile,
                onInterview: () =>
                    _configureAndGenerate(mode: PracticeMode.interview),
                onResume: _openCameraRoom,
                onJobs: () => setState(() => _selectedTab = 2),
                onLeaderboard: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => LeaderboardPage(viewModel: _viewModel),
                  ),
                ),
                onLearner: (entry) => showDialog<void>(
                  context: context,
                  builder: (_) => PublicLearnerProfileDialog(
                      viewModel: _viewModel, entry: entry),
                ),
              ),
              PracticeTab(
                viewModel: _viewModel,
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(_profile.displayName),
                onOpenProfile: () => setState(() => _selectedTab = 4),
                onStartPractice: (mode, questionCount, durationSeconds) =>
                    _configureAndGenerate(
                  mode: mode,
                  questionCount: questionCount,
                  durationSeconds: durationSeconds,
                ),
                onUploadDocument: (kind) =>
                    _viewModel.uploadPracticeDocument(kind: kind),
                onDeleteDocument: _deleteDocument,
                onOpenCamera: _openCameraRoom,
                onOpenResult: _openPracticeResult,
              ),
              OpportunitiesTab(
                viewModel: _viewModel,
                onStartPractice: () =>
                    _configureAndGenerate(mode: PracticeMode.interview),
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(_profile.displayName),
                onOpenProfile: () => setState(() => _selectedTab = 4),
                onPracticeReady: () async {
                  if (!mounted) return;
                  setState(() => _selectedTab = 1);
                  await _openCameraRoom();
                },
              ),
              InboxTab(
                viewModel: _viewModel,
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(_profile.displayName),
                onOpenProfile: () => setState(() => _selectedTab = 4),
                onOpenConversation: (conversation) async {
                  await Navigator.of(context).push<void>(MaterialPageRoute(
                    builder: (_) => ConversationPage(
                        viewModel: _viewModel, conversation: conversation),
                  ));
                  if (mounted) await _viewModel.loadConversations();
                },
              ),
              ProfileTab(
                profile: _profile,
                settings: _settings,
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(_profile.displayName),
                onOpenProfile: () => setState(() => _selectedTab = 4),
                onLocaleChanged: widget.onLocaleChanged,
                cvDocuments: _viewModel.cvDocuments,
                uploadingCv: _viewModel.uploading,
                onUploadCv: _viewModel.uploadProfileCv,
                onDeleteCv: _deleteDocument,
                onUpdatePrivacy: _updatePrivacy,
                onUpdateProfile: _updateProfile,
                onSignOut: _signOut,
              ),
            ],
          ),
          bottomNavigationBar: AppNavigationBar(
            selectedIndex: const [2, 0, 1, 3, 4][_selectedTab],
            onDestinationSelected: (index) {
              const routeForDestination = [1, 2, 0, 3, 4];
              setState(() => _selectedTab = routeForDestination[index]);
            },
            destinations: [
              AppNavigationDestination(
                icon: Icon(Icons.auto_awesome_outlined),
                selectedIcon: Icon(Icons.auto_awesome),
                label: context.tr('nav-practice'),
              ),
              AppNavigationDestination(
                icon: Icon(Icons.work_outline),
                selectedIcon: Icon(Icons.work),
                label: context.tr('nav-jobs'),
              ),
              AppNavigationDestination(
                icon: Icon(Icons.home_outlined),
                selectedIcon: Icon(Icons.home_rounded),
                label: context.tr('nav-home'),
              ),
              AppNavigationDestination(
                  icon: Icon(Icons.forum_outlined),
                  selectedIcon: Icon(Icons.forum),
                  label: context.tr('nav-inbox')),
              AppNavigationDestination(
                  icon: Icon(Icons.person_outline),
                  selectedIcon: Icon(Icons.person),
                  label: context.tr('nav-profile')),
            ],
          ),
        ),
      );

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return '${parts.first.substring(0, 1)}${parts.last.substring(0, 1)}'
        .toUpperCase();
  }

  @override
  void dispose() {
    _lifecycleListener.dispose();
    unawaited(_pushForegroundSubscription.cancel());
    unawaited(_pushOpenedSubscription.cancel());
    _viewModel.dispose();
    super.dispose();
  }
}

class _PracticeProcessingDialog extends StatelessWidget {
  const _PracticeProcessingDialog({required this.viewModel});

  final LearnerViewModel viewModel;

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: Text(context.tr('practice-start-session')),
        content: AnimatedBuilder(
          animation: viewModel,
          builder: (context, _) {
            final generating = viewModel.generating;
            return Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const LinearProgressIndicator(),
                const SizedBox(height: 16),
                Text(
                  generating
                      ? context.tr('practice-building-set')
                      : context.tr('common-processing'),
                  style: Theme.of(context)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                Text(generating
                    ? context.tr('practice-ai-preparing')
                    : context.tr('common-processing')),
              ],
            );
          },
        ),
      );
}
