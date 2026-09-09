import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../core/api/api_client.dart';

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
  });

  final PracticeMode mode;
  final int questionCount;
  final int durationSeconds;
  final String language;
}

class LearnerViewModel extends ChangeNotifier {
  LearnerViewModel({required ApiClient api, required Session session})
      : _api = api,
        _session = session;

  final ApiClient _api;
  final Session _session;

  bool uploading = false;
  bool generating = false;
  bool savingAnswer = false;
  bool evaluating = false;
  bool mediaUploading = false;
  String? mediaStatus;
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
  PracticeSession? practiceSession;
  CoachingInsight? coachingInsight;
  List<PracticeSession> history = const [];
  List<PublicLeaderboardEntry> publicLeaderboard = const [];
  List<Opportunity> opportunities = const [];
  List<LearnerApplication> applications = const [];
  List<Conversation> conversations = const [];
  List<AppNotification> notifications = const [];
  List<DocumentStatus> cvDocuments = const [];
  int unreadNotificationCount = 0;
  List<ConversationMessage> activeMessages = const [];
  String? activeConversationId;
  int _messageRequestVersion = 0;
  final Set<String> appliedOpportunityIds = <String>{};
  int answerRevision = 0;
  String? pendingIdempotencyKey;
  String? error;

  String get accessToken => _session.accessToken;
  String get sessionUserId => _session.user['id'] as String? ?? '';

  Future<void> initialize() async {
    await Future.wait([
      loadHistory(),
      loadPublicLeaderboard(),
      loadOpportunities(),
      loadApplications(),
      loadConversations(),
      loadNotifications(),
      loadDocuments(),
    ]);
  }

  Future<void> loadDocuments() async {
    try {
      cvDocuments = await _api.documents(accessToken);
      if (document == null && cvDocuments.isNotEmpty) {
        document = cvDocuments.first;
      }
    } catch (exception) {
      error = exception.toString();
    } finally {
      documentsLoading = false;
      notifyListeners();
    }
  }

  Future<void> uploadProfileCv() async {
    uploading = true;
    clearError(notify: false);
    notifyListeners();
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['pdf'],
        withData: true,
      );
      final file = result?.files.single;
      if (file == null || file.bytes == null) return;
      if (file.size > 10 * 1024 * 1024) {
        throw ApiException('PDF must be smaller than 10 MB');
      }
      final upload = await _api.createUpload(accessToken,
          filename: file.name, size: file.size);
      await _api.uploadBytes(upload, file.bytes!);
      var current = await _api.completeDocument(accessToken, upload.documentId);
      document = current;
      notifyListeners();
      for (var attempt = 0;
          attempt < 20 &&
              current.status != 'READY' &&
              current.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(const Duration(milliseconds: 1200));
        current = await _api.document(accessToken, upload.documentId);
        document = current;
        notifyListeners();
      }
      if (current.status != 'READY') {
        throw ApiException('CV processing failed: ${current.status}');
      }
      cvDocuments = [
        current,
        ...cvDocuments.where((item) => item.id != current.id)
      ];
    } catch (exception) {
      error = exception.toString();
    } finally {
      uploading = false;
      notifyListeners();
    }
  }

  Future<void> loadOpportunities() async {
    try {
      opportunities = await _api.opportunities(accessToken);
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
      final file = result?.files.single;
      if (file == null || file.bytes == null) return null;
      if (file.size > 10 * 1024 * 1024) {
        throw ApiException('PDF must be smaller than 10 MB');
      }
      final upload = await _api.createUpload(accessToken,
          filename: file.name, size: file.size);
      await _api.uploadBytes(upload, file.bytes!);
      var current = await _api.completeDocument(accessToken, upload.documentId);
      document = current;
      notifyListeners();
      for (var attempt = 0;
          attempt < 20 &&
              current.status != 'READY' &&
              current.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(const Duration(milliseconds: 1200));
        current = await _api.document(accessToken, upload.documentId);
        document = current;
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
    messagesLoading = true;
    notifyListeners();
    try {
      final loaded = await _api.messages(accessToken, conversationId);
      if (requestVersion != _messageRequestVersion ||
          activeConversationId != conversationId) {
        return;
      }
      activeMessages = loaded;
      await _api.markConversationRead(accessToken, conversationId);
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
    if (conversationId == null || messagesLoading) return;
    try {
      final latest = await _api.messages(
        accessToken,
        conversationId,
        since: activeMessages.isEmpty ? null : activeMessages.last.createdAt,
      );
      if (activeConversationId != conversationId) return;
      if (latest.isEmpty) return;
      final known = activeMessages.map((message) => message.id).toSet();
      final incoming = latest.where((message) => !known.contains(message.id));
      if (incoming.isNotEmpty) {
        activeMessages = [...activeMessages, ...incoming];
        await _api.markConversationRead(accessToken, conversationId);
        notifyListeners();
      }
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
    }
  }

  Future<void> sendMessage(String conversationId, String body) async {
    if (body.trim().isEmpty) return;
    try {
      final message =
          await _api.sendMessage(accessToken, conversationId, body.trim());
      if (activeConversationId == conversationId) {
        activeMessages = [...activeMessages, message];
        notifyListeners();
      }
      await loadConversations();
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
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
  Future<void> refreshPracticeStatus() async {
    final current = practiceSession;
    if (current == null) return;
    try {
      final refreshed = await _api.practice(accessToken, current.id);
      practiceSession = refreshed;
      if (refreshed.status == 'COMPLETED' &&
          refreshed.evaluation?.status == 'SUCCEEDED') {
        coachingInsight = await _api.coaching(accessToken, refreshed.id);
      }
      notifyListeners();
    } catch (exception) {
      error = exception.toString();
      notifyListeners();
    }
  }

  Future<bool> pickAndUpload(PracticeConfig config) async {
    uploading = true;
    clearError(notify: false);
    notifyListeners();
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['pdf'],
        withData: true,
        withReadStream: true,
      );
      final file = result?.files.single;
      if (file == null) return false;
      final bytes = file.bytes ?? await _readSelectedFile(file);
      final size = bytes.length;
      if (size > 10 * 1024 * 1024) {
        throw ApiException('PDF must be smaller than 10 MB');
      }
      final upload = await _api.createUpload(
        accessToken,
        filename: file.name,
        size: size,
      );
      await _api.uploadBytes(upload, bytes);
      var current = await _api.completeDocument(accessToken, upload.documentId);
      document = current;
      notifyListeners();
      for (var attempt = 0;
          attempt < 20 &&
              current.status != 'READY' &&
              current.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(const Duration(milliseconds: 1200));
        current = await _api.document(accessToken, upload.documentId);
        document = current;
        notifyListeners();
      }
      if (current.status == 'FAILED') {
        throw ApiException('Document processing failed');
      }
      if (current.status != 'READY') {
        throw ApiException('Document processing timed out');
      }
      await generatePractice(current.filename, config: config);
      return practiceSession != null;
    } catch (exception) {
      error = exception.toString();
      return false;
    } finally {
      uploading = false;
      notifyListeners();
    }
  }

  Future<List<int>> _readSelectedFile(PlatformFile file) async {
    final stream = file.readStream;
    if (stream == null) {
      throw ApiException('The selected PDF could not be read');
    }
    final bytes = <int>[];
    await for (final chunk in stream) {
      bytes.addAll(chunk);
      if (bytes.length > 10 * 1024 * 1024) {
        throw ApiException('PDF must be smaller than 10 MB');
      }
    }
    return bytes;
  }

  Future<void> generatePractice(String filename,
      {required PracticeConfig config}) async {
    generating = true;
    practiceSession = null;
    notifyListeners();
    try {
      var questionSet = await _api.generateQuestionSet(
        accessToken,
        documentId: document!.id,
        title: '${filename.replaceAll('.pdf', '')} practice',
        questionCount: config.questionCount,
        mode: config.mode.apiValue,
        language: config.language,
        durationSeconds: config.durationSeconds,
      );
      for (var attempt = 0;
          attempt < 20 &&
              questionSet.status != 'READY' &&
              questionSet.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(const Duration(milliseconds: 1000));
        questionSet = await _api.questionSet(accessToken, questionSet.id);
      }
      if (questionSet.status != 'READY') {
        throw ApiException('Question generation failed: ${questionSet.status}');
      }
      final published =
          await _api.publishQuestionSet(accessToken, questionSet.id);
      practiceSession = await _api.startPractice(accessToken, published.id);
      answerRevision = 0;
      pendingIdempotencyKey = null;
    } catch (exception) {
      error = exception.toString();
    } finally {
      generating = false;
      notifyListeners();
    }
  }

  void markAnswerChanged() {
    pendingIdempotencyKey = null;
  }

  Future<void> saveAnswer(Question question, String response) async {
    if (response.trim().isEmpty || practiceSession == null) return;
    savingAnswer = true;
    notifyListeners();
    final key = pendingIdempotencyKey ??
        'answer-${DateTime.now().microsecondsSinceEpoch}';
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
      practiceSession = practiceSession!.copyWith(
        currentQuestionOrder: saved.currentQuestionOrder,
      );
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

  Future<void> completePractice() async {
    if (practiceSession == null) return;
    evaluating = true;
    notifyListeners();
    try {
      final completed =
          await _api.completePractice(accessToken, practiceSession!.id);
      var evaluated = await _api.evaluatePractice(accessToken, completed.id);
      for (var attempt = 0;
          attempt < 20 &&
              evaluated.evaluation?.status != 'SUCCEEDED' &&
              evaluated.evaluation?.status != 'FAILED';
          attempt += 1) {
        await Future<void>.delayed(const Duration(milliseconds: 1000));
        evaluated = await _api.practice(accessToken, completed.id);
      }
      practiceSession = evaluated;
      coachingInsight = await _api.coaching(accessToken, completed.id);
      await loadHistory();
    } catch (exception) {
      error = exception.toString();
    } finally {
      evaluating = false;
      notifyListeners();
    }
  }

  Future<void> uploadCapturedVideo(Uint8List bytes,
      {String mime = 'video/mp4'}) async {
    final session = practiceSession;
    if (session == null || bytes.isEmpty) return;
    mediaUploading = true;
    mediaStatus = 'UPLOADING';
    clearError(notify: false);
    notifyListeners();
    try {
      final upload = await _api.createMediaUpload(accessToken, session.id,
          size: bytes.length, mime: mime);
      await _api.uploadMediaBytes(upload, bytes, mime);
      await _api.completeMediaUpload(
          accessToken, session.id, upload.captureId, bytes);
      mediaStatus = 'ANALYZING';
    } catch (exception) {
      mediaStatus = 'FAILED';
      error = exception.toString();
    } finally {
      mediaUploading = false;
      notifyListeners();
    }
  }

  void clearError({bool notify = true}) {
    error = null;
    if (notify) notifyListeners();
  }
}
