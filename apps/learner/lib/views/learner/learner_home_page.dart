import 'dart:async';

import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';
import 'home_tab.dart';
import 'practice_tab.dart';
import 'practice_camera_page.dart';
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
  late UserSettings _settings;
  int _selectedTab = 0;
  Timer? _inboxSyncTimer;

  @override
  void initState() {
    super.initState();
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
    );
    if (mounted) setState(() => _settings = next);
  }

  Future<void> _configureAndUpload([PracticeMode? initialMode]) async {
    final config = await Navigator.of(context).push<PracticeConfig>(
      MaterialPageRoute(
        builder: (_) => PracticeSetupSheet(
            initialMode: initialMode ?? PracticeMode.interview),
      ),
    );
    if (config == null || !mounted) return;
    final processing = showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _PracticeProcessingDialog(viewModel: _viewModel),
    );
    final started = await _viewModel.pickAndUpload(config);
    if (mounted && Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    }
    await processing;
    if (!mounted) return;
    if (started && _viewModel.practiceSession != null) {
      await _openCameraRoom();
    } else if (_viewModel.error != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_viewModel.error!)),
      );
    }
  }

  Future<void> _openCameraRoom() async {
    final session = _viewModel.practiceSession;
    if (session == null || session.questionSet.questions.isEmpty) return;
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => PracticeCameraPage(
          session: session,
          onSaveAnswer: _viewModel.saveAnswer,
          onUploadMedia: (bytes, {mime = 'video/mp4'}) =>
              _viewModel.uploadCapturedVideo(bytes, mime: mime),
          onCompletePractice: () async {
            await _viewModel.completePractice();
            if (mounted) Navigator.of(context).pop();
          },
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
          body: IndexedStack(
            index: _selectedTab,
            children: [
              HomeTab(
                viewModel: _viewModel,
                profile: widget.profile,
                onStartInterview: () =>
                    _configureAndUpload(PracticeMode.interview),
                onStartPresentation: () =>
                    _configureAndUpload(PracticeMode.presentation),
                onOpenPractice: () => setState(() => _selectedTab = 1),
                onOpenJobs: () => setState(() => _selectedTab = 2),
                onOpenProfile: () => setState(() => _selectedTab = 4),
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(widget.profile.displayName),
              ),
              PracticeTab(
                viewModel: _viewModel,
                profile: widget.profile,
                settings: _settings,
                onStartPractice: () => _configureAndUpload(),
                onOpenCamera: _openCameraRoom,
              ),
              OpportunitiesTab(
                viewModel: _viewModel,
                onPracticeReady: () async {
                  if (!mounted) return;
                  setState(() => _selectedTab = 1);
                  await _openCameraRoom();
                },
              ),
              InboxTab(
                viewModel: _viewModel,
                onOpenConversation: (conversation) async {
                  await Navigator.of(context).push<void>(MaterialPageRoute(
                    builder: (_) => ConversationPage(
                        viewModel: _viewModel, conversation: conversation),
                  ));
                  if (mounted) await _viewModel.loadConversations();
                },
              ),
              ProfileTab(
                profile: widget.profile,
                settings: _settings,
                onLocaleChanged: widget.onLocaleChanged,
                cvDocuments: _viewModel.cvDocuments,
                uploadingCv: _viewModel.uploading,
                onUploadCv: _viewModel.uploadProfileCv,
                onUpdatePrivacy: _updatePrivacy,
                onSignOut: widget.onSignOut,
              ),
            ],
          ),
          bottomNavigationBar: AppNavigationBar(
            selectedIndex: _selectedTab,
            onDestinationSelected: (index) {
              setState(() => _selectedTab = index);
            },
            destinations: [
              AppNavigationDestination(
                icon: Icon(Icons.home_outlined),
                selectedIcon: Icon(Icons.home),
                label: context.tr('nav-home'),
              ),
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
