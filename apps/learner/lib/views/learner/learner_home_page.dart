import 'dart:async';

import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';
import 'home_tab.dart';
import 'practice_tab.dart';
import 'practice_camera_page.dart';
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
  Timer? _inboxSyncTimer;
  bool _startingPractice = false;
  bool _openingPracticeRoom = false;

  @override
  void initState() {
    super.initState();
    _profile = widget.profile;
    _settings = widget.settings;
    _viewModel = LearnerViewModel(api: widget.api, session: widget.session)
      ..initialize();
    _inboxSyncTimer = Timer.periodic(const Duration(seconds: 10), (_) {
      _viewModel.loadConversations();
      _viewModel.loadNotifications();
      _viewModel.refreshPracticeStatus();
    });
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

  Future<void> _configureAndGenerate({
    PracticeMode mode = PracticeMode.interview,
    int? questionCount,
    int? durationSeconds,
  }) async {
    if (_startingPractice) return;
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
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(_viewModel.error!)),
          );
        }
        return;
      }
      if (!mounted) return;
      final selectedDocument = document;
      final config = await Navigator.of(context).push<PracticeConfig>(
        MaterialPageRoute(
          builder: (_) => PracticeSetupSheet(
            document: selectedDocument,
            interviewDocument: _viewModel.document,
            presentationDocument: _viewModel.presentationDocument,
            initialMode: mode,
            initialLanguage: practiceLanguage,
            initialQuestionCount: questionCount ?? 5,
            initialDurationSeconds: durationSeconds ?? 900,
          ),
        ),
      );
      if (config == null || !mounted) return;
      final configuredDocument = config.documentKind == 'PRESENTATION'
          ? _viewModel.presentationDocument
          : _viewModel.document;
      if (configuredDocument == null || configuredDocument.status != 'READY') {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('Tài liệu cho hình thức này chưa sẵn sàng.')),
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
        await _openCameraRoom();
      } else if (_viewModel.error != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(_viewModel.error!)),
        );
      }
    } catch (exception) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(exception.toString())),
        );
      }
    } finally {
      _startingPractice = false;
    }
  }

  Future<void> _openCameraRoom() async {
    if (_openingPracticeRoom) return;
    final session = _viewModel.practiceSession;
    if (session == null) return;
    if (session.status == 'COMPLETED') {
      await _openPracticeResult(session);
      return;
    }
    if (session.status != 'IN_PROGRESS' ||
        session.questionSet.questions.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Buổi luyện tập chưa sẵn sàng.')),
        );
      }
      return;
    }
    _openingPracticeRoom = true;
    try {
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
        ),
      ),
    );
  }

  Future<void> _openNotifications() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => NotificationsSheet(
        viewModel: _viewModel,
        onOpenJobs: () {
          if (mounted) setState(() => _selectedTab = 2);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _viewModel,
        builder: (context, _) => Scaffold(
          appBar: AppBar(
            toolbarHeight: 76,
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
          ),
          body: IndexedStack(
            index: _selectedTab,
            children: [
              HomeTab(
                viewModel: _viewModel,
                profile: _profile,
                onStartInterview: () =>
                    _configureAndGenerate(mode: PracticeMode.interview),
                onStartPresentation: () =>
                    _configureAndGenerate(mode: PracticeMode.presentation),
                onStartQuickPractice: (mode, questionCount, durationSeconds) =>
                    _configureAndGenerate(
                        mode: mode,
                        questionCount: questionCount,
                        durationSeconds: durationSeconds),
                onOpenPractice: () => setState(() => _selectedTab = 1),
                onOpenJobs: () => setState(() => _selectedTab = 2),
                onOpenProfile: () => setState(() => _selectedTab = 4),
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(_profile.displayName),
              ),
              PracticeTab(
                viewModel: _viewModel,
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(_profile.displayName),
                onOpenProfile: () => setState(() => _selectedTab = 4),
                onStartPractice: (mode) => _configureAndGenerate(mode: mode),
                onUploadDocument: (kind) =>
                    _viewModel.uploadPracticeDocument(kind: kind),
                onOpenCamera: _openCameraRoom,
                onOpenResult: _openPracticeResult,
              ),
              OpportunitiesTab(
                viewModel: _viewModel,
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
                onUpdatePrivacy: _updatePrivacy,
                onUpdateProfile: _updateProfile,
                onSignOut: widget.onSignOut,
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
    _inboxSyncTimer?.cancel();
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
