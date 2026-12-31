import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../core/api/api_client.dart';
import '../core/coaching/realtime_coaching.dart';
import '../core/storage/coaching_outbox.dart';

enum PracticeMode { interview, presentation }

extension PracticeModeCopy on PracticeMode {
  String get apiValue =>
      this == PracticeMode.presentation ? 'PRESENTATION' : 'INTERVIEW';
  String titleKey() => this == PracticeMode.presentation
      ? 'practice-presentation-studio'
      : 'practice-interview-camera';
  String descriptionKey() => this == PracticeMode.presentation
      ? 'practice-presentation-description'
      : 'practice-interview-description';
  IconData get icon => this == PracticeMode.presentation
      ? Icons.slideshow_outlined
      : Icons.forum_outlined;
}

class PracticeConfig {
  const PracticeConfig({
    required this.mode,
    required this.questionCount,
    required this.durationSeconds,
    required this.language,
    this.documentKind = 'CV',
  });

  final PracticeMode mode;
  final int questionCount;
  final int durationSeconds;
  final String language;
  final String documentKind;
}

enum PracticeFlowPhase {
  idle,
  selectingFile,
  uploadingDocument,
  extractingDocument,
  generatingQuestions,
  ready,
  inProgress,
  uploadingMedia,
  evaluating,
  completed,
  failed,
}

class LearnerViewModel extends ChangeNotifier {
  LearnerViewModel({required ApiClient api, required Session session})
      : _api = api,
        _session = session {
    _lifecycleListener = AppLifecycleListener(
      onPause: _pauseRealtime,
      onResume: _resumeRealtime,
    );
  }

  final ApiClient _api;
  final Session _session;
  final CoachingOutbox _coachingOutbox = const CoachingOutbox();

  bool uploading = false;
  bool generating = false;
  bool savingAnswer = false;
  bool evaluating = false;
  bool mediaUploading = false;
  bool practiceChatLoading = false;
  bool practiceChatSending = false;
  String? mediaStatus;
  PracticeFlowPhase practicePhase = PracticeFlowPhase.idle;
  List<MediaCapture> mediaCaptures = const [];
  bool historyLoading = true;
  bool leaderboardLoading = true;
  bool opportunitiesLoading = true;
  bool applicationsLoading = true;
  bool conversationsLoading = true;
  bool notificationsLoading = true;
  bool documentsLoading = true;
  bool messagesLoading = false;
  String? applyingOpportunityId;
  DocumentStatus? document;
  DocumentStatus? presentationDocument;
  PracticeSession? practiceSession;
  CoachingInsight? coachingInsight;
  List<PracticeSession> history = const [];
  List<PublicLeaderboardEntry> publicLeaderboard = const [];
  List<Opportunity> opportunities = const [];
  String opportunitySearch = '';
  String opportunityCategory = '';
  List<LearnerApplication> applications = const [];
  List<Conversation> conversations = const [];
  List<AppNotification> notifications = const [];
  List<DocumentStatus> cvDocuments = const [];
  List<DocumentStatus> presentationDocuments = const [];
  int unreadNotificationCount = 0;
  List<ConversationMessage> activeMessages = const [];
  List<PracticeChatMessage> practiceChatMessages = const [];
  final Map<String, String> _practiceChatIdempotencyKeys = {};
  String? activeConversationId;
  int _messageRequestVersion = 0;
  final Set<String> appliedOpportunityIds = <String>{};
  int answerRevision = 0;
  String? pendingIdempotencyKey;
  String? error;
  Timer? _realtimeRetryTimer;
  StreamSubscription<RealtimeEvent>? _realtimeSubscription;
  bool _disposed = false;
  bool _appPaused = false;
  bool _viewingConversation = false;
  late final AppLifecycleListener _lifecycleListener;

  String get accessToken =>
      _api.currentSession?.accessToken ?? _session.accessToken;
  String get sessionUserId => _session.user['id'] as String? ?? '';

  /// True when the learner is actively viewing [conversationId] in foreground.
  bool isViewingConversation(String? conversationId) =>
      conversationId != null &&
      conversationId.isNotEmpty &&
      _viewingConversation &&
      activeConversationId == conversationId &&
      !_appPaused;

  Future<void> initialize() async {
    _connectRealtime();
    await Future.wait([
      loadHistory(),
      loadPublicLeaderboard(),
      loadOpportunities(),
      loadApplications(),
      loadConversations(),
      loadNotifications(),
      loadDocuments(),
    ]);
    await flushCoachingOutbox();
    _restoreActivePractice();
  }

  Future<void> flushCoachingOutbox() async {
    final pending = await _coachingOutbox.read();
    for (final item in pending) {
      try {
        await _api.saveCoachingSummary(
            accessToken, item.sessionId, item.summary,
            idempotencyKey: item.idempotencyKey);
        await _coachingOutbox.remove(item.sessionId);
        if (practiceSession?.id == item.sessionId) {
          practiceSession = await _api.practice(accessToken, item.sessionId);
        }
      } catch (_) {
        // Keep the aggregate locally and retry on the next app initialization.
      }
    }
    notifyListeners();
  }

  void _connectRealtime() {
    if (_disposed || _appPaused || _realtimeSubscription != null) return;
    _realtimeRetryTimer?.cancel();
    _realtimeSubscription = _api.realtimeEvents(accessToken).listen(
      (event) {
        unawaited(_handleRealtime(event));
      },
      onError: (_, __) {
        _realtimeSubscription = null;
        _scheduleRealtimeReconnect();
      },
      onDone: () {
        _realtimeSubscription = null;
        _scheduleRealtimeReconnect();
      },
      cancelOnError: true,
    );
  }

  void _pauseRealtime() {
    _appPaused = true;
    _realtimeRetryTimer?.cancel();
    _realtimeRetryTimer = null;
    unawaited(_realtimeSubscription?.cancel());
    _realtimeSubscription = null;
  }

  void _resumeRealtime() {
    _appPaused = false;
    _connectRealtime();
  }

  void _scheduleRealtimeReconnect() {
    if (_disposed || _realtimeRetryTimer != null) return;
    _realtimeRetryTimer = Timer(const Duration(seconds: 3), () {
      _realtimeRetryTimer = null;
      _connectRealtime();
    });
  }

  Future<void> _handleRealtime(RealtimeEvent event) async {
    if (_disposed) return;
    switch (event.type) {
      case 'realtime.connected':
        await Future.wait([
          loadHistory(),
          loadPublicLeaderboard(),
          loadOpportunities(),
          loadApplications(),
          loadConversations(),
          loadNotifications(),
          loadDocuments(),
        ]);
        break;
      case 'message.created':
      case 'conversation.created':
      case 'conversation.read':
        await loadConversations();
        final conversationId = event.data['conversationId'] as String?;
        if (conversationId != null && conversationId == activeConversationId) {
          await refreshActiveMessages();
        }
        break;
      case 'notification.created':
      case 'notification.read':
      case 'notification.read-all':
        await loadNotifications();
        break;
      case 'opportunity.created':
      case 'opportunity.updated':
      case 'opportunity.published':
      case 'opportunity.closed':
        await loadOpportunities();
        break;
      case 'application.created':
      case 'application.updated':
      case 'application.invited':
      case 'application.status.updated':
        await loadApplications();
        break;
      case 'document.ready':
        await loadDocuments();
        break;
      case 'practice.evaluation.ready':
        await refreshPracticeStatus();
        break;
      case 'media.analyzed':
        await refreshMediaStatus();
        break;
      default:
        break;
    }
  }

  void _restoreActivePractice() {
    if (practiceSession != null) return;
    final active = history.cast<PracticeSession?>().firstWhere(
          (session) => session?.status == 'IN_PROGRESS',
          orElse: () => null,
        );
    if (active == null) return;
    practiceSession = active;
    practicePhase = PracticeFlowPhase.inProgress;
    notifyListeners();
    unawaited(refreshMediaStatus());
  }

  Future<void> loadDocuments() async {
    try {
      final documents = await _api.documents(accessToken);
      final selectedCvId = document?.id;
      final selectedPresentationId = presentationDocument?.id;
      cvDocuments = documents.where((item) => item.kind == 'CV').toList();
      presentationDocuments =
          documents.where((item) => item.kind == 'PRESENTATION').toList();
      // Retain an explicit choice across refreshes; never infer one from the
      // first or most recent item in the library.
      document = cvDocuments.cast<DocumentStatus?>().firstWhere(
            (item) => item?.id == selectedCvId,
            orElse: () => null,
          );
      presentationDocument =
          presentationDocuments.cast<DocumentStatus?>().firstWhere(
                (item) => item?.id == selectedPresentationId,
                orElse: () => null,
              );
    } catch (exception) {
      error = exception.toString();
    } finally {
      documentsLoading = false;
      notifyListeners();
    }
  }

  Future<void> uploadProfileCv() => uploadPracticeDocument(kind: 'CV');

  void selectPracticeDocument(DocumentStatus selected) {
    if (selected.kind == 'PRESENTATION') {
      presentationDocument = selected;
    } else if (selected.kind == 'CV') {
      document = selected;
    } else {
      throw ArgumentError.value(
          selected.kind, 'selected.kind', 'Unsupported practice document');
    }
    clearError(notify: false);
    notifyListeners();
  }

  Future<void> uploadPracticeDocument({required String kind}) async {
    if (kind != 'CV' && kind != 'PRESENTATION') {
      throw ArgumentError.value(kind, 'kind', 'Unsupported practice document');
    }
    uploading = true;
    clearError(notify: false);
    notifyListeners();
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['pdf'],
        withData: true,
      );
      final file =
          (result == null || result.files.isEmpty) ? null : result.files.first;
      if (file == null || file.bytes == null) return;
      if (file.size > 20 * 1024 * 1024) {
        throw ApiException('PDF must be at most 20 MiB');
      }
      final extractedText = await _api.extractPdfText(
        file.bytes!,
        sourcePath: file.path,
      );
      final upload = await _api.createUpload(accessToken,
          filename: file.name, size: file.size, kind: kind);
      await _api.uploadBytes(upload, file.bytes!);
      var current = await _api.completeDocument(
        accessToken,
        upload.documentId,
        extractedText: extractedText,
      );
      _setPracticeDocument(current);
      notifyListeners();
      for (var attempt = 0;
          attempt < 20 &&
              current.status != 'READY' &&
              current.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(const Duration(milliseconds: 1200));
        current = await _api.document(accessToken, upload.documentId);
        _setPracticeDocument(current);
        notifyListeners();
      }
      if (current.status != 'READY') {
        final label = kind == 'PRESENTATION' ? 'Presentation PDF' : 'CV';
        throw ApiException('$label processing failed: ${current.status}');
      }
      _setPracticeDocument(current);
    } catch (exception) {
      error = exception.toString();
    } finally {
      uploading = false;
      notifyListeners();
    }
  }

  void _setPracticeDocument(DocumentStatus current) {
    if (current.kind == 'PRESENTATION') {
      presentationDocuments = [
        current,
        ...presentationDocuments.where((item) => item.id != current.id),
      ];
      presentationDocument = current;
    } else {
      cvDocuments = [
        current,
        ...cvDocuments.where((item) => item.id != current.id),
      ];
      document = current;
    }
  }

  Future<void> deletePracticeDocument(String id) async {
    await _api.deleteDocument(accessToken, id);
    cvDocuments = cvDocuments.where((item) => item.id != id).toList();
    presentationDocuments =
        presentationDocuments.where((item) => item.id != id).toList();
    if (document?.id == id) document = null;
    if (presentationDocument?.id == id) presentationDocument = null;
    notifyListeners();
  }

  List<Opportunity> get visibleOpportunities {
    final query = opportunitySearch.trim().toLowerCase();
    return opportunities.where((item) {
      final text =
          '${item.title} ${item.description} ${item.requiredSkills.join(' ')}'
              .toLowerCase();
      final matchesQuery = query.isEmpty || text.contains(query);
      final matchesCategory = opportunityCategory.isEmpty ||
          text.contains(opportunityCategory.toLowerCase());
      return matchesQuery && matchesCategory;
    }).toList();
  }

  void setOpportunityCategory(String category) {
    opportunityCategory = category;
    notifyListeners();
  }

  Future<void> searchOpportunities(String search) async {
    opportunitySearch = search;
    await loadOpportunities(search: search);
  }

  Future<void> loadOpportunities({String? search}) async {
    try {
      if (search != null) opportunitySearch = search;
      opportunities =
          await _api.opportunities(accessToken, search: opportunitySearch);
    } catch (exception) {
      error = exception.toString();
    } finally {
      opportunitiesLoading = false;
      notifyListeners();
    }
  }

  Future<void> loadApplications() async {
    try {
      applications = await _api.myApplications(accessToken);
      appliedOpportunityIds
        ..clear()
        ..addAll(applications.map((item) => item.opportunityId));
    } catch (exception) {
      error = exception.toString();
    } finally {
      applicationsLoading = false;
      notifyListeners();
    }
  }

  Future<void> applyToOpportunity(String opportunityId) async {
    applyingOpportunityId = opportunityId;
    clearError(notify: false);
    notifyListeners();
    try {
      await _api.applyToOpportunity(accessToken, opportunityId);
      appliedOpportunityIds.add(opportunityId);
      await loadApplications();
    } catch (exception) {
      error = exception.toString();
    } finally {
      applyingOpportunityId = null;
      notifyListeners();
    }
  }

  Future<CvMatchResult?> uploadAndMatchCv(Opportunity opportunity) async {
    uploading = true;
    clearError(notify: false);
    notifyListeners();
    try {
      final result = await FilePicker.platform.pickFiles(
          type: FileType.custom,
          allowedExtensions: const ['pdf'],
          withData: true);
      final file =
          (result == null || result.files.isEmpty) ? null : result.files.first;
      if (file == null || file.bytes == null) return null;
      if (file.size > 20 * 1024 * 1024) {
        throw ApiException('PDF must be at most 20 MiB');
      }
      final extractedText = await _api.extractPdfText(
        file.bytes!,
        sourcePath: file.path,
      );
      final upload = await _api.createUpload(accessToken,
          filename: file.name, size: file.size);
      await _api.uploadBytes(upload, file.bytes!);
      var current = await _api.completeDocument(
        accessToken,
        upload.documentId,
        extractedText: extractedText,
      );
      _setPracticeDocument(current);
      notifyListeners();
      for (var attempt = 0;
          attempt < 20 &&
              current.status != 'READY' &&
              current.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(const Duration(milliseconds: 1200));
        current = await _api.document(accessToken, upload.documentId);
        _setPracticeDocument(current);
        notifyListeners();
      }
      if (current.status != 'READY') {
        throw ApiException('CV processing failed: ${current.status}');
      }
      return await _api.matchOpportunityCv(
          accessToken, opportunity.id, current.id);
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
      return null;
    } finally {
      uploading = false;
      notifyListeners();
    }
  }

  Future<void> startPracticeFromMatch(
      CvMatchResult match, PracticeConfig config) async {
    document = match.document;
    await generatePractice(match.document.filename, config: config);
  }

  Future<void> loadConversations() async {
    try {
      conversations = await _api.conversations(accessToken);
    } catch (exception) {
      error = exception.toString();
    } finally {
      conversationsLoading = false;
      notifyListeners();
    }
  }

  Future<void> loadNotifications() async {
    try {
      final feed = await _api.notifications(accessToken);
      notifications = feed.items;
      unreadNotificationCount = feed.unreadCount;
    } catch (exception) {
      error = exception.toString();
    } finally {
      notificationsLoading = false;
      notifyListeners();
    }
  }

  Future<void> markNotificationRead(String id) async {
    try {
      await _api.markNotificationRead(accessToken, id);
      notifications = notifications
          .map((item) => item.id == id
              ? AppNotification(
                  id: item.id,
                  type: item.type,
                  title: item.title,
                  body: item.body,
                  readAt: DateTime.now(),
                  createdAt: item.createdAt,
                  data: item.data)
              : item)
          .toList();
      unreadNotificationCount =
          notifications.where((item) => item.readAt == null).length;
      notifyListeners();
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
    }
  }

  Future<void> markAllNotificationsRead() async {
    try {
      await _api.markAllNotificationsRead(accessToken);
      final now = DateTime.now();
      notifications = notifications
          .map((item) => AppNotification(
              id: item.id,
              type: item.type,
              title: item.title,
              body: item.body,
              readAt: item.readAt ?? now,
              createdAt: item.createdAt,
              data: item.data))
          .toList();
      unreadNotificationCount = 0;
      notifyListeners();
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
    }
  }

  Future<void> loadMessages(String conversationId) async {
    final requestVersion = ++_messageRequestVersion;
    activeConversationId = conversationId;
    _viewingConversation = true;
    messagesLoading = true;
    notifyListeners();
    try {
      final loaded = await _api.messages(accessToken, conversationId);
      if (requestVersion != _messageRequestVersion ||
          activeConversationId != conversationId) {
        return;
      }
      activeMessages = loaded;
      if (_viewingConversation && !_appPaused) {
        await _api.markConversationRead(accessToken, conversationId);
      }
    } catch (exception) {
      if (requestVersion != _messageRequestVersion) return;
      error = exception.toString();
    } finally {
      if (requestVersion == _messageRequestVersion) {
        messagesLoading = false;
        notifyListeners();
      }
    }
  }

  Future<void> refreshActiveMessages() async {
    final conversationId = activeConversationId;
    if (conversationId == null ||
        !_viewingConversation ||
        _appPaused ||
        messagesLoading) {
      return;
    }
    try {
      final latest = await _api.messages(
        accessToken,
        conversationId,
        since: activeMessages.isEmpty ? null : activeMessages.last.createdAt,
      );
      if (activeConversationId != conversationId ||
          !_viewingConversation ||
          _appPaused) {
        return;
      }
      if (latest.isEmpty) return;
      final merged = [...activeMessages];
      var changed = false;
      var hasIncoming = false;
      for (final message in latest) {
        final index = merged.indexWhere((item) => item.id == message.id);
        if (index < 0) {
          merged.add(message);
          changed = true;
          hasIncoming = true;
        } else if (merged[index].readAt != message.readAt) {
          merged[index] = message;
          changed = true;
        }
      }
      if (changed) {
        activeMessages = merged;
        if (hasIncoming && !_appPaused && _viewingConversation) {
          await _api.markConversationRead(accessToken, conversationId);
        }
        notifyListeners();
      }
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
    }
  }

  void closeConversation(String conversationId, {bool notify = true}) {
    if (activeConversationId != conversationId) return;
    activeConversationId = null;
    _viewingConversation = false;
    _messageRequestVersion++;
    messagesLoading = false;
    activeMessages = const [];
    if (notify) notifyListeners();
  }

  Future<MessageAttachment> uploadConversationImage(
    String conversationId, {
    required String filename,
    required List<int> bytes,
  }) =>
      _api.uploadConversationImage(
        accessToken,
        conversationId,
        filename: filename,
        bytes: bytes,
      );

  Future<void> sendMessage(
    String conversationId,
    String body, {
    List<MessageAttachment> attachments = const [],
  }) async {
    if (body.trim().isEmpty && attachments.isEmpty) return;
    try {
      final message = await _api.sendMessage(
        accessToken,
        conversationId,
        body.trim(),
        attachments: attachments,
      );
      if (activeConversationId == conversationId) {
        if (!activeMessages.any((item) => item.id == message.id)) {
          activeMessages = [...activeMessages, message];
        }
        notifyListeners();
      }
      await loadConversations();
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
      rethrow;
    }
  }

  Future<void> loadPublicLeaderboard() async {
    try {
      publicLeaderboard = await _api.publicLeaderboard(accessToken);
    } catch (exception) {
      error = exception.toString();
    } finally {
      leaderboardLoading = false;
      notifyListeners();
    }
  }

  Future<PublicLearnerProfile> publicLearnerProfile(String id) =>
      _api.publicLearnerProfile(accessToken, id);

  Future<void> loadHistory() async {
    try {
      history = await _api.history(accessToken);
      _restoreActivePractice();
    } catch (exception) {
      error = exception.toString();
    } finally {
      historyLoading = false;
      notifyListeners();
    }
  }

  /// Re-reads the authoritative session/evaluation state from the BE.
  /// Workers can finish asynchronously after the camera room has closed, so
  /// the Practice tab uses this to show when the score is actually available.
  Future<PracticeSession?> refreshPracticeStatus({String? sessionId}) async {
    final current = _practiceSessionById(sessionId);
    if (current == null) return null;
    try {
      final refreshed = await _api.practice(accessToken, current.id);
      _storePracticeSession(refreshed);
      if (refreshed.status == 'COMPLETED' &&
          refreshed.evaluation?.status == 'SUCCEEDED') {
        coachingInsight = await _api.coaching(accessToken, refreshed.id);
        practicePhase = PracticeFlowPhase.completed;
      } else if (refreshed.status == 'COMPLETED') {
        practicePhase = refreshed.evaluation?.status == 'FAILED'
            ? PracticeFlowPhase.failed
            : PracticeFlowPhase.evaluating;
      } else if (refreshed.status == 'IN_PROGRESS') {
        practicePhase = PracticeFlowPhase.inProgress;
      }
      notifyListeners();
      return refreshed;
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
      return current;
    }
  }

  Future<void> refreshMediaStatus({String? sessionId}) async {
    final current = _practiceSessionById(sessionId);
    if (current == null) return;
    // Realtime coaching sessions intentionally have no MediaCapture. Avoid
    // touching the legacy media endpoint once an aggregate summary exists.
    if (current.coachingSummary != null) {
      mediaCaptures = const [];
      mediaStatus = current.coachingStatus;
      notifyListeners();
      return;
    }
    try {
      mediaCaptures = await _api.mediaCaptures(accessToken, current.id);
      if (mediaCaptures.isEmpty) {
        mediaStatus = null;
      } else {
        final latest = mediaCaptures.first;
        mediaStatus = latest.analysisStatus ?? latest.status;
      }
      notifyListeners();
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
    }
  }

  PracticeSession? _practiceSessionById(String? sessionId) {
    if (sessionId == null || practiceSession?.id == sessionId) {
      return practiceSession;
    }
    for (final session in history) {
      if (session.id == sessionId) return session;
    }
    return null;
  }

  void _storePracticeSession(PracticeSession session) {
    if (practiceSession?.id == session.id) {
      practiceSession = session;
      return;
    }
    final index = history.indexWhere((item) => item.id == session.id);
    if (index >= 0) {
      history = [
        ...history.take(index),
        session,
        ...history.skip(index + 1),
      ];
    }
  }

  Future<void> generatePractice(String filename,
      {required PracticeConfig config}) async {
    generating = true;
    practicePhase = PracticeFlowPhase.generatingQuestions;
    practiceSession = null;
    notifyListeners();
    try {
      final expectedKind =
          config.mode == PracticeMode.presentation ? 'PRESENTATION' : 'CV';
      if (config.documentKind != expectedKind) {
        throw ApiException('Practice mode and reference document do not match');
      }
      final currentDocument =
          expectedKind == 'PRESENTATION' ? presentationDocument : document;
      if (currentDocument == null || currentDocument.status != 'READY') {
        throw ApiException(
            'Upload and finish processing the required PDF before creating a question set');
      }
      var questionSet = await _api.generateQuestionSet(
        accessToken,
        documentId: currentDocument.id,
        title: filename.replaceAll('.pdf', ''),
        questionCount: config.questionCount,
        mode: config.mode.apiValue,
        language: config.language,
        durationSeconds: config.durationSeconds,
      );
      for (var attempt = 0;
          attempt < 60 &&
              questionSet.status != 'READY' &&
              questionSet.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(_pollDelay(attempt));
        questionSet = await _api.questionSet(accessToken, questionSet.id);
      }
      if (questionSet.status != 'READY') {
        throw ApiException('Question generation failed: ${questionSet.status}');
      }
      final published =
          await _api.publishQuestionSet(accessToken, questionSet.id);
      practiceSession = await _api.startPractice(accessToken, published.id);
      practicePhase = PracticeFlowPhase.ready;
      answerRevision = 0;
      pendingIdempotencyKey = null;
    } catch (exception) {
      error = exception.toString();
      practicePhase = PracticeFlowPhase.failed;
    } finally {
      generating = false;
      notifyListeners();
    }
  }

  void markAnswerChanged() {
    pendingIdempotencyKey = null;
  }

  void preparePracticeResume() {
    final current = practiceSession;
    if (current == null) return;
    if (current.questionSet.questions.isEmpty) return;
    final questionIndex = current.currentQuestionOrder
        .clamp(0, current.questionSet.questions.length - 1)
        .toInt();
    SessionAnswer? answer;
    for (final item in current.answers) {
      if (item.questionId == current.questionSet.questions[questionIndex].id) {
        answer = item;
        break;
      }
    }
    answerRevision = answer?.revision ?? 0;
    pendingIdempotencyKey = null;
  }

  Future<void> saveAnswer(Question question, String response) async {
    if (response.trim().isEmpty || practiceSession == null) return;
    savingAnswer = true;
    notifyListeners();
    final key = pendingIdempotencyKey ??
        'answer-${DateTime.now().microsecondsSinceEpoch}';
    pendingIdempotencyKey = key;
    try {
      final saved = await _api.saveAnswer(
        accessToken,
        practiceSession!.id,
        question.id,
        response: response.trim(),
        revision: answerRevision,
        idempotencyKey: key,
      );
      final movedToNext =
          saved.currentQuestionOrder != practiceSession!.currentQuestionOrder;
      final current = practiceSession!;
      final answers = [
        ...current.answers.where((answer) => answer.questionId != question.id),
        saved.answer,
      ];
      practiceSession = practiceSession!.copyWith(
        currentQuestionOrder: saved.currentQuestionOrder,
        answers: answers,
      );
      practicePhase = PracticeFlowPhase.inProgress;
      answerRevision = movedToNext ? 0 : saved.revision;
      pendingIdempotencyKey = movedToNext ? null : key;
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
      rethrow;
    } finally {
      savingAnswer = false;
      notifyListeners();
    }
  }

  Future<bool> completePractice() async {
    final current = practiceSession;
    if (current == null) return false;
    evaluating = true;
    clearError(notify: false);
    notifyListeners();
    try {
      final completed = await _api.completePractice(accessToken, current.id);
      practiceSession = completed;
      if (completed.status != 'COMPLETED') {
        error = 'The practice session was not completed by the server.';
        practicePhase = PracticeFlowPhase.inProgress;
        return false;
      }
      practicePhase = PracticeFlowPhase.evaluating;
      try {
        practiceSession =
            await _api.evaluatePractice(accessToken, completed.id);
        practicePhase = practiceSession?.evaluation?.status == 'FAILED'
            ? PracticeFlowPhase.failed
            : practiceSession?.evaluation?.status == 'SUCCEEDED'
                ? PracticeFlowPhase.completed
                : PracticeFlowPhase.evaluating;
      } catch (exception) {
        // Completion is authoritative and must not be undone because the
        // worker queue is unavailable. Refresh the evaluation state so the
        // result page can offer a retry when the API recorded a failed job.
        error = exception.toString();
        try {
          practiceSession = await _api.practice(accessToken, completed.id);
          practicePhase = practiceSession?.evaluation?.status == 'FAILED'
              ? PracticeFlowPhase.failed
              : PracticeFlowPhase.evaluating;
        } catch (_) {
          practicePhase = PracticeFlowPhase.evaluating;
        }
      }
      await refreshMediaStatus();
      await loadHistory();
      return true;
    } catch (exception) {
      error = exception.toString();
      practicePhase = PracticeFlowPhase.inProgress;
      return false;
    } finally {
      evaluating = false;
      notifyListeners();
    }
  }

  Future<void> submitCoachingSummary(RealtimeCoachingSummary summary) async {
    final session = practiceSession;
    if (session == null) return;
    clearError(notify: false);
    final coaching = CoachingSummary.fromJson(summary.toJson());
    final idempotencyKey =
        'coaching-${session.id}-${summary.durationMs}-${summary.framesAnalyzed}';
    try {
      final saved = await _api.saveCoachingSummary(
        accessToken,
        session.id,
        coaching,
        idempotencyKey: idempotencyKey,
      );
      practiceSession = saved;
      await _coachingOutbox.remove(session.id);
      notifyListeners();
    } catch (exception) {
      await _coachingOutbox.upsert(CoachingOutboxItem(
          sessionId: session.id,
          idempotencyKey: idempotencyKey,
          summary: coaching));
      error = 'Could not submit real-time coaching data. Please try again.';
      notifyListeners();
      rethrow;
    }
  }

  Future<void> retryEvaluation({String? sessionId}) async {
    final session = _practiceSessionById(sessionId);
    if (session == null || session.status != 'COMPLETED') return;
    evaluating = true;
    practicePhase = PracticeFlowPhase.evaluating;
    clearError(notify: false);
    notifyListeners();
    try {
      final refreshed = await _api.evaluatePractice(accessToken, session.id);
      _storePracticeSession(refreshed);
      practicePhase = refreshed.evaluation?.status == 'FAILED'
          ? PracticeFlowPhase.failed
          : refreshed.evaluation?.status == 'SUCCEEDED'
              ? PracticeFlowPhase.completed
              : PracticeFlowPhase.evaluating;
    } catch (exception) {
      error = exception.toString();
      practicePhase = PracticeFlowPhase.failed;
    } finally {
      evaluating = false;
      notifyListeners();
    }
  }

  Future<void> loadPracticeChat(String sessionId) async {
    practiceChatLoading = true;
    practiceChatMessages = const [];
    notifyListeners();
    try {
      practiceChatMessages =
          await _api.practiceChatMessages(accessToken, sessionId);
    } finally {
      practiceChatLoading = false;
      notifyListeners();
    }
  }

  String _newChatIdempotencyKey() {
    final time = DateTime.now().microsecondsSinceEpoch.toRadixString(16);
    final suffix = time
        .padLeft(12, '0')
        .substring(time.length > 12 ? time.length - 12 : 0);
    return '00000000-0000-4000-8000-$suffix';
  }

  Future<void> sendPracticeChatMessage(String sessionId, String message) async {
    practiceChatSending = true;
    notifyListeners();
    final idempotencyKey = _practiceChatIdempotencyKeys.putIfAbsent(
        message, _newChatIdempotencyKey);
    try {
      final reply = await _api.sendPracticeChatMessage(
        accessToken,
        sessionId,
        message,
        idempotencyKey: idempotencyKey,
      );
      _practiceChatIdempotencyKeys.remove(message);
      final ids = reply.map((item) => item.id).toSet();
      practiceChatMessages = [
        ...practiceChatMessages.where((item) => !ids.contains(item.id)),
        ...reply,
      ];
    } finally {
      practiceChatSending = false;
      notifyListeners();
    }
  }

  Future<void> deletePracticeChat(String sessionId) async {
    await _api.deletePracticeChat(accessToken, sessionId);
    practiceChatMessages = const [];
    notifyListeners();
  }

  Future<void> cancelPractice() async {
    final session = practiceSession;
    if (session == null || session.status != 'IN_PROGRESS') return;
    try {
      await _api.cancelPractice(accessToken, session.id);
    } catch (exception) {
      error = exception.toString();
    } finally {
      practiceSession = null;
      practicePhase = PracticeFlowPhase.idle;
      answerRevision = 0;
      pendingIdempotencyKey = null;
      history = history.where((item) => item.id != session.id).toList();
      notifyListeners();
    }
  }

  Duration _pollDelay(int attempt) {
    if (attempt < 5) return const Duration(seconds: 1);
    if (attempt < 15) return const Duration(seconds: 2);
    return const Duration(seconds: 3);
  }

  void clearError({bool notify = true}) {
    error = null;
    if (notify) notifyListeners();
  }

  @override
  void notifyListeners() {
    // Network, queue, and picker futures can finish after the owning page has
    // disposed this view model. Ignore those late notifications instead of
    // throwing from ChangeNotifier and interrupting the current native UI.
    if (_disposed) return;
    super.notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _realtimeRetryTimer?.cancel();
    unawaited(_realtimeSubscription?.cancel());
    _lifecycleListener.dispose();
    super.dispose();
  }
}
