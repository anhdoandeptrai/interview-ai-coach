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
import 'practice_result_page.dart';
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
  late final StreamSubscription<ForegroundPushNotification>
      _pushForegroundSubscription;
  late final StreamSubscription<Map<String, dynamic>> _pushOpenedSubscription;
  bool _startingPractice = false;
  bool _openingPracticeRoom = false;
  OverlayEntry? _topNotificationEntry;
  Timer? _topNotificationTimer;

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
      (message) {
        unawaited(_viewModel.loadNotifications());
        if (!mounted) return;
        final type = message.data['type']?.toString();
        final conversationId = message.data['conversationId']?.toString();
        // Do not interrupt when the learner is already viewing this conversation.
        if (type == 'MESSAGE' &&
            _viewModel.isViewingConversation(conversationId)) {
          return;
        }
        final title = message.title?.trim() ?? '';
        final body = message.body?.trim() ?? '';
        if (title.isEmpty && body.isEmpty) return;
        _showTopNotificationBanner(
          title: title,
          body: body,
          data: message.data,
        );
      },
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
      accessToken: _viewModel.accessToken,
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
      _viewModel.accessToken,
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
      _viewModel.accessToken,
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
            scrollable: true,
            title: Text(l10n.t('document-delete-title')),
            content: Text(l10n.t('document-delete-confirm', {
              'filename': document.filename,
            })),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext, false),
                child: Text(l10n.t('common-cancel')),
              ),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: Theme.of(dialogContext).colorScheme.error,
                  foregroundColor: Theme.of(dialogContext).colorScheme.onError,
                ),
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

  Future<DocumentStatus?> _choosePracticeSource(String kind) async {
    final l10n = AppLocalizations.of(context);
    final choice = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.folder_open_rounded),
              title: Text(l10n.t('practice-source-my-documents')),
              subtitle: Text(l10n.t('practice-source-my-documents-helper')),
              onTap: () => Navigator.of(sheetContext).pop('library'),
            ),
            ListTile(
              leading: const Icon(Icons.upload_file_rounded),
              title: Text(l10n.t('practice-source-device')),
              subtitle: Text(l10n.t('practice-source-device-helper')),
              onTap: () => Navigator.of(sheetContext).pop('device'),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
    if (!mounted || choice == null) return null;
    if (choice == 'device') {
      await _viewModel.uploadPracticeDocument(kind: kind);
      return kind == 'PRESENTATION'
          ? _viewModel.presentationDocument
          : _viewModel.document;
    }

    final documents = kind == 'PRESENTATION'
        ? _viewModel.presentationDocuments
        : _viewModel.cvDocuments;
    final selected = await showModalBottomSheet<DocumentStatus>(
      context: context,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.only(bottom: 16),
          children: [
            for (final item in documents)
              ListTile(
                leading: const Icon(Icons.picture_as_pdf_outlined),
                title: Text(item.filename,
                    maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: Text(l10n.t(item.status == 'READY'
                    ? 'practice-flow-document-ready'
                    : item.status == 'FAILED'
                        ? 'practice-flow-document-failed'
                        : 'practice-flow-document-processing')),
                enabled: item.status == 'READY',
                onTap: () => Navigator.of(sheetContext).pop(item),
              ),
            if (documents.isEmpty)
              ListTile(title: Text(l10n.t('practice-source-no-documents'))),
          ],
        ),
      ),
    );
    if (selected != null) _viewModel.selectPracticeDocument(selected);
    return selected;
  }

  Future<void> _configureAndGenerate({
    PracticeMode mode = PracticeMode.interview,
    int? questionCount,
    int? durationSeconds,
    String? language,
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
        document = await _choosePracticeSource(kind);
      }
      if (document == null || document.status != 'READY') {
        if (!mounted) return;
        if (_viewModel.error != null) {
          await _showError(_viewModel.error!);
        }
        return;
      }
      if (!mounted) return;
      final config = PracticeConfig(
        mode: mode,
        questionCount: questionCount ?? 5,
        durationSeconds: durationSeconds ?? 15 * 60,
        language: language ?? practiceLanguage,
        documentKind: kind,
      );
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
        if (_viewModel.practiceSession?.status == 'IN_PROGRESS') {
          await _viewModel.cancelPractice();
        }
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
        await _openCameraRoom();
      } else if (_viewModel.error != null) {
        await _showError(_viewModel.error!);
      }
    } catch (exception) {
      await _showError(exception.toString());
    } finally {
      _startingPractice = false;
    }
  }

  Future<void> _openCameraRoom() async {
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
      _viewModel.preparePracticeResume();
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => PracticeCameraPage(
            session: session,
            onSaveAnswer: _viewModel.saveAnswer,
            onSubmitCoachingSummary: _viewModel.submitCoachingSummary,
            onCompletePractice: _viewModel.completePractice,
            onCancelPractice: _viewModel.cancelPractice,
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
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Theme.of(context).colorScheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => FractionallySizedBox(
        heightFactor: 0.9,
        child: NotificationsSheet(
          viewModel: _viewModel,
          onOpenConversation: _openConversationFromNotification,
          onOpenJobs: () {
            if (mounted) setState(() => _selectedTab = 2);
          },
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
                  backgroundColor: Theme.of(context).colorScheme.surface,
                  title: AppHeader(
                    initials: _initials(_profile.displayName),
                    onOpenNotifications: _openNotifications,
                    unreadNotificationCount: _viewModel.unreadNotificationCount,
                    onOpenProfile: () => setState(() => _selectedTab = 4),
                  ),
                )
              : null,
          body: AppTabStack(
            index: _selectedTab,
            children: [
              HomeDashboardTab(
                viewModel: _viewModel,
                profile: _profile,
                onInterview: () => setState(() => _selectedTab = 1),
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
                onStartPractice: (config) => _configureAndGenerate(
                  mode: config.mode,
                  questionCount: config.questionCount,
                  durationSeconds: config.durationSeconds,
                  language: config.language,
                ),
                onUploadDocument: (kind) =>
                    _viewModel.uploadPracticeDocument(kind: kind),
                onDeleteDocument: _deleteDocument,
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
            centerIndex: 2,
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

  void _dismissTopNotificationBanner() {
    _topNotificationTimer?.cancel();
    _topNotificationTimer = null;
    _topNotificationEntry?.remove();
    _topNotificationEntry = null;
  }

  void _showTopNotificationBanner({
    required String title,
    required String body,
    required Map<String, dynamic> data,
  }) {
    final overlay = Overlay.maybeOf(context, rootOverlay: true);
    if (overlay == null) return;
    _dismissTopNotificationBanner();
    final actionLabel = AppLocalizations.of(context).t('common-view');
    late final OverlayEntry entry;
    entry = OverlayEntry(
      builder: (overlayContext) {
        final topPad = MediaQuery.paddingOf(overlayContext).top;
        final scheme = Theme.of(overlayContext).colorScheme;
        return Positioned(
          top: topPad + 10,
          left: 14,
          right: 14,
          child: Dismissible(
            key: ValueKey('top-noti-${DateTime.now().microsecondsSinceEpoch}'),
            direction: DismissDirection.up,
            onDismissed: (_) => _dismissTopNotificationBanner(),
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: () {
                  _dismissTopNotificationBanner();
                  unawaited(_handlePushOpen(data));
                },
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: scheme.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: scheme.outlineVariant.withValues(alpha: 0.65),
                    ),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x240F172A),
                        blurRadius: 20,
                        offset: Offset(0, 8),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Image.asset(
                        'assets/brand/uef-noti-logo.png',
                        width: 32,
                        height: 32,
                        fit: BoxFit.contain,
                        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text.rich(
                              TextSpan(
                                children: [
                                  TextSpan(
                                    text: 'UEF ',
                                    style: TextStyle(
                                      color: Color(0xFFE31837),
                                      fontWeight: FontWeight.w800,
                                      fontSize: 12,
                                    ),
                                  ),
                                  TextSpan(
                                    text: 'Coach',
                                    style: TextStyle(
                                      color: Color(0xFF0068B7),
                                      fontWeight: FontWeight.w800,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (title.isNotEmpty)
                              Text(
                                title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 14,
                                  color: scheme.onSurface,
                                ),
                              ),
                            if (body.isNotEmpty)
                              Text(
                                body,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 13,
                                  color: scheme.onSurfaceVariant,
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        actionLabel,
                        style: TextStyle(
                          color: scheme.primary,
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
    _topNotificationEntry = entry;
    overlay.insert(entry);
    _topNotificationTimer = Timer(
      const Duration(seconds: 4),
      _dismissTopNotificationBanner,
    );
  }

  @override
  void dispose() {
    _dismissTopNotificationBanner();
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
        scrollable: true,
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
