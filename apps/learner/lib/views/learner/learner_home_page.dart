import 'dart:async';

import 'package:flutter/material.dart';
import 'package:interview_mobile_ui/mobile_ui.dart';

import '../../core/api/api_client.dart';
import '../../core/i18n/app_localizations.dart';
import '../../viewmodels/learner_view_model.dart';
import 'camera_capture_page.dart';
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

  Future<void> _captureVideo() async {
    if (_viewModel.practiceSession == null) return;
    final session = _viewModel.practiceSession!;
    final questions = session.questionSet.questions;
    final index = session.currentQuestionOrder.clamp(0, questions.length - 1).toInt();
    final capture = await Navigator.of(context).push<CapturedVideo>(
      MaterialPageRoute(builder: (_) => CameraCapturePage(
        title: context.tr(session.questionSet.mode == 'PRESENTATION' ? 'camera-record-presentation' : 'camera-record-interview'),
        modeLabel: context.tr(session.questionSet.mode == 'PRESENTATION' ? 'practice-presentation' : 'practice-interview'),
        prompt: questions.isEmpty ? null : questions[index].prompt,
      )),
    );
    if (capture != null && mounted) {
      await _viewModel.uploadCapturedVideo(capture.bytes, mime: capture.mime);
    }
  }

  Future<void> _configureAndUpload() async {
    final config = await showModalBottomSheet<PracticeConfig>(
      context: context,
      isScrollControlled: true,
      showDragHandle: false,
      builder: (_) => const PracticeSetupSheet(),
    );
    if (config == null || !mounted) return;
    await _viewModel.pickAndUpload(config);
    if (mounted && _viewModel.practiceSession != null) {
      await _openCameraRoom();
    }
  }

  Future<void> _openCameraRoom() async {
    final session = _viewModel.practiceSession;
    if (session == null || session.questionSet.questions.isEmpty) return;
    await Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => PracticeCameraPage(
          session: session,
          onCaptureVideo: _captureVideo,
          onCompletePractice: () async {
            await _viewModel.completePractice();
            if (mounted) Navigator.of(context).pop();
          },
        ),
      ),
    );
  }

  Future<void> _openInbox() async {
    await Navigator.of(context).push<void>(MaterialPageRoute(builder: (_) => InboxPage(viewModel: _viewModel)));
    if (mounted) await _viewModel.loadConversations();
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
                onStartPractice: _configureAndUpload,
                onOpenPractice: () => setState(() => _selectedTab = 1),
                onOpenJobs: () => setState(() => _selectedTab = 2),
                onOpenProfile: () => setState(() => _selectedTab = 3),
                onOpenNotifications: _openNotifications,
                unreadNotificationCount: _viewModel.unreadNotificationCount,
                initials: _initials(widget.profile.displayName),
              ),
              PracticeTab(
                viewModel: _viewModel,
                profile: widget.profile,
                settings: _settings,
                onStartPractice: _configureAndUpload,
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
              ProfileTab(
                profile: widget.profile,
                settings: widget.settings,
                onLocaleChanged: widget.onLocaleChanged,
                cvDocuments: _viewModel.cvDocuments,
                uploadingCv: _viewModel.uploading,
                onUploadCv: _viewModel.uploadProfileCv,
                onUpdatePrivacy: _updatePrivacy,
                onSignOut: widget.onSignOut,
              ),
            ],
          ),
          bottomNavigationBar: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AppNavigationBar(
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
                    icon: Icon(Icons.person_outline),
                    selectedIcon: Icon(Icons.person),
                    label: context.tr('nav-profile'),
                  ),
                ],
              ),
              _InboxDock(
                conversations: _viewModel.conversations,
                onTap: _openInbox,
              ),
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

class _InboxDock extends StatelessWidget {
  const _InboxDock({required this.conversations, required this.onTap});

  final List<Conversation> conversations;
  final Future<void> Function() onTap;

  @override
  Widget build(BuildContext context) {
    final latest = conversations.isEmpty ? null : conversations.first;
    return SafeArea(
      top: false,
      child: Material(
        color: Theme.of(context).colorScheme.surfaceContainerLow,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
            child: Row(
              children: [
                Badge(
                  isLabelVisible: conversations.isNotEmpty,
                  label: Text('${conversations.length}'),
                  child: Icon(Icons.forum_outlined,
                      color: Theme.of(context).colorScheme.primary),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(context.tr('nav-inbox'), style: Theme.of(context).textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w800)),
                      Text(
                        latest?.preview?.body ?? context.tr('inbox-dock-hint'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
