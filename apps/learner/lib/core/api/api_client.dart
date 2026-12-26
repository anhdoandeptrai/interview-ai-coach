import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:crypto/crypto.dart';
import 'package:cryptography/cryptography.dart' as cryptography;
import 'package:flutter/foundation.dart';
import 'package:flutter_pdf_text/flutter_pdf_text.dart';
import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import 'package:pdfx/pdfx.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

class ApiException implements Exception {
  ApiException(this.message, [this.statusCode]);
  final String message;
  final int? statusCode;
  @override
  String toString() => message;
}

class TranslationCatalog {
  TranslationCatalog(
      {required this.locale, required this.version, required this.entries});
  final String locale;
  final int version;
  final Map<String, String> entries;

  factory TranslationCatalog.fromJson(Map<String, dynamic> json) =>
      TranslationCatalog(
        locale: json['locale'] as String? ?? 'en',
        version: json['version'] as int? ?? 0,
        entries: (json['entries'] as Map? ?? const {})
            .map((key, value) => MapEntry(key.toString(), value.toString())),
      );
}

class Session {
  Session(
      {required this.accessToken,
      required this.refreshToken,
      required this.user});
  final String accessToken;
  final String refreshToken;
  final Map<String, dynamic> user;
  factory Session.fromJson(Map<String, dynamic> json) => Session(
      accessToken: json['accessToken'] as String,
      refreshToken: json['refreshToken'] as String,
      user: Map<String, dynamic>.from(json['user'] as Map));
  Map<String, dynamic> toJson() =>
      {'accessToken': accessToken, 'refreshToken': refreshToken, 'user': user};
}

class UserProfile {
  UserProfile(
      {required this.id,
      required this.email,
      required this.displayName,
      this.phone,
      this.bio,
      required this.roles});
  final String id;
  final String email;
  final String displayName;
  final String? phone;
  final String? bio;
  final List<String> roles;
  factory UserProfile.fromJson(Map<String, dynamic> json) => UserProfile(
      id: json['id'] as String,
      email: json['email'] as String,
      displayName: json['displayName'] as String,
      phone: json['phone'] as String?,
      bio: json['bio'] as String?,
      roles: List<String>.from(json['roles'] as List));
}

class UserSettings {
  UserSettings(
      {required this.theme,
      required this.notificationsEnabled,
      required this.defaultDurationSeconds,
      required this.publicEmail,
      required this.publicBio,
      required this.publicCv,
      required this.allowRecruiterMessages,
      required this.researchDataConsent,
      required this.researchConsentVersion,
      required this.researchConsentedAt,
      required this.geminiTextConsent,
      required this.geminiTextConsentVersion,
      required this.geminiTextConsentedAt,
      required this.facialScoringConsent,
      required this.facialScoringConsentVersion,
      required this.facialScoringConsentedAt});
  final String theme;
  final bool notificationsEnabled;
  final int defaultDurationSeconds;
  final bool publicEmail;
  final bool publicBio;
  final bool publicCv;
  final bool allowRecruiterMessages;
  final bool researchDataConsent;
  final String? researchConsentVersion;
  final DateTime? researchConsentedAt;
  final bool geminiTextConsent;
  final String? geminiTextConsentVersion;
  final DateTime? geminiTextConsentedAt;
  final bool facialScoringConsent;
  final String? facialScoringConsentVersion;
  final DateTime? facialScoringConsentedAt;
  factory UserSettings.fromJson(Map<String, dynamic> json) => UserSettings(
      theme: json['theme'] as String,
      notificationsEnabled: json['notificationsEnabled'] as bool,
      defaultDurationSeconds: json['defaultDurationSeconds'] as int,
      publicEmail: json['publicEmail'] as bool? ?? true,
      publicBio: json['publicBio'] as bool? ?? true,
      publicCv: json['publicCv'] as bool? ?? true,
      allowRecruiterMessages: json['allowRecruiterMessages'] as bool? ?? true,
      researchDataConsent: json['researchDataConsent'] == true &&
          json['researchConsentVersion'] == 'research.v1',
      researchConsentVersion: json['researchConsentVersion'] as String?,
      researchConsentedAt: json['researchConsentedAt'] == null
          ? null
          : DateTime.tryParse(json['researchConsentedAt'] as String),
      geminiTextConsent: json['geminiTextConsent'] == true &&
          json['geminiTextConsentVersion'] == 'external-text-ai.v1',
      geminiTextConsentVersion: json['geminiTextConsentVersion'] as String?,
      geminiTextConsentedAt: json['geminiTextConsentedAt'] == null
          ? null
          : DateTime.tryParse(json['geminiTextConsentedAt'] as String),
      facialScoringConsent: json['facialScoringConsent'] == true &&
          json['facialScoringConsentVersion'] == 'facial-scoring-consent.v2',
      facialScoringConsentVersion:
          json['facialScoringConsentVersion'] as String?,
      facialScoringConsentedAt: json['facialScoringConsentedAt'] == null
          ? null
          : DateTime.tryParse(json['facialScoringConsentedAt'] as String));
}

class DocumentUpload {
  DocumentUpload({required this.documentId, required this.uploadUrl});
  final String documentId;
  final String uploadUrl;
  factory DocumentUpload.fromJson(Map<String, dynamic> json) => DocumentUpload(
      documentId: json['documentId'] as String,
      uploadUrl: json['uploadUrl'] as String);
}

class DocumentStatus {
  DocumentStatus(
      {required this.id,
      required this.filename,
      required this.status,
      this.kind = 'CV',
      this.extractedText});
  final String id;
  final String filename;
  final String status;
  final String kind;
  final String? extractedText;
  factory DocumentStatus.fromJson(Map<String, dynamic> json) => DocumentStatus(
      id: json['id'] as String,
      filename: json['filename'] as String,
      status: json['extractionStatus'] as String,
      kind: json['kind'] as String? ?? 'CV',
      extractedText: json['extractedText'] as String?);
}

class Question {
  Question(
      {required this.id,
      required this.prompt,
      required this.category,
      required this.difficulty,
      required this.order,
      this.sourcePage,
      this.sourceSection});
  final String id;
  final String prompt;
  final String category;
  final String difficulty;
  final int order;
  final int? sourcePage;
  final String? sourceSection;
  factory Question.fromJson(Map<String, dynamic> json) => Question(
      id: json['id'] as String,
      prompt: json['prompt'] as String,
      category: json['category'] as String,
      difficulty: json['difficulty'] as String,
      order: json['order'] as int,
      sourcePage: json['sourcePage'] as int?,
      sourceSection: json['sourceSection'] as String?);
}

class QuestionSet {
  QuestionSet(
      {required this.id,
      required this.title,
      required this.status,
      required this.mode,
      required this.language,
      required this.durationSeconds,
      required this.questions});
  final String id;
  final String title;
  final String status;
  final String mode;
  final String language;
  final int durationSeconds;
  final List<Question> questions;
  factory QuestionSet.fromJson(Map<String, dynamic> json) => QuestionSet(
      id: json['id'] as String,
      title: json['title'] as String,
      status: json['status'] as String,
      mode: json['mode'] as String? ?? 'INTERVIEW',
      language: json['language'] as String? ?? 'vi',
      durationSeconds: json['durationSeconds'] as int? ?? 900,
      questions: (json['questions'] as List)
          .map((item) =>
              Question.fromJson(Map<String, dynamic>.from(item as Map)))
          .toList());
}

class PracticeEvaluation {
  PracticeEvaluation(
      {required this.status,
      this.score,
      this.scoreVersion,
      this.breakdown = const [],
      this.summary,
      this.strengths = const [],
      this.improvements = const [],
      this.confidence,
      this.scoreComposition});
  final String status;
  final int? score;
  final String? scoreVersion;
  final List<ScoreDimension> breakdown;
  final String? summary;
  final List<String> strengths;
  final List<String> improvements;
  final double? confidence;
  final Map<String, dynamic>? scoreComposition;
  factory PracticeEvaluation.fromJson(Map<String, dynamic> json) {
    final feedback = json['feedback'] is Map
        ? Map<String, dynamic>.from(json['feedback'] as Map)
        : <String, dynamic>{};
    return PracticeEvaluation(
        status: json['status'] as String,
        score: json['score'] as int?,
        scoreVersion: feedback['scoreVersion'] as String?,
        breakdown: (feedback['breakdown'] as List? ?? const [])
            .map((item) =>
                ScoreDimension.fromJson(Map<String, dynamic>.from(item as Map)))
            .toList(),
        summary: feedback['summary'] as String?,
        strengths:
            List<String>.from(feedback['strengths'] as List? ?? const []),
        improvements:
            List<String>.from(feedback['improvements'] as List? ?? const []),
        confidence: (feedback['confidence'] as num?)?.toDouble(),
        scoreComposition: feedback['scoreComposition'] is Map
            ? Map<String, dynamic>.from(feedback['scoreComposition'] as Map)
            : null);
  }
}

class PracticeAiRun {
  PracticeAiRun({
    required this.id,
    required this.jobName,
    required this.status,
    required this.provider,
    this.model,
    this.promptVersion,
    this.errorCode,
    this.latencyMs,
    required this.createdAt,
    this.completedAt,
  });

  final String id;
  final String jobName;
  final String status;
  final String? provider;
  final String? model;
  final String? promptVersion;
  final String? errorCode;
  final int? latencyMs;
  final DateTime createdAt;
  final DateTime? completedAt;

  factory PracticeAiRun.fromJson(Map<String, dynamic> json) => PracticeAiRun(
        id: json['id'] as String,
        jobName: json['jobName'] as String,
        status: json['status'] as String,
        provider: json['provider'] as String?,
        model: json['model'] as String?,
        promptVersion: json['promptVersion'] as String?,
        errorCode: json['errorCode'] as String?,
        latencyMs: json['latencyMs'] as int?,
        createdAt: DateTime.parse(json['createdAt'] as String),
        completedAt: json['completedAt'] == null
            ? null
            : DateTime.tryParse(json['completedAt'] as String),
      );
}

class ScoreDimension {
  ScoreDimension(
      {required this.label,
      required this.score,
      required this.weight,
      required this.evidence});
  final String label;
  final int score;
  final int weight;
  final String evidence;
  factory ScoreDimension.fromJson(Map<String, dynamic> json) => ScoreDimension(
      label: json['label'] as String,
      score: json['score'] as int,
      weight: json['weight'] as int,
      evidence: json['evidence'] as String);
}

class CoachingInsight {
  CoachingInsight({
    required this.status,
    required this.score,
    required this.scoreVersion,
    required this.dimensions,
    required this.strengths,
    required this.focusAreas,
    required this.nextActions,
    required this.contentStatus,
    required this.voiceStatus,
    required this.nonVerbalStatus,
    required this.voiceInsight,
    required this.nonVerbalInsight,
    required this.facialExpressions,
  });
  final String status;
  final int? score;
  final String? scoreVersion;
  final List<ScoreDimension> dimensions;
  final List<String> strengths;
  final List<String> focusAreas;
  final List<String> nextActions;
  final String contentStatus;
  final String voiceStatus;
  final String nonVerbalStatus;
  final MediaInsight? voiceInsight;
  final MediaInsight? nonVerbalInsight;
  final FacialExpressionInsight? facialExpressions;

  factory CoachingInsight.fromJson(Map<String, dynamic> json) {
    final modalities = Map<String, dynamic>.from(json['modalities'] as Map);
    final mediaInsights = Map<String, dynamic>.from(
        json['mediaInsights'] as Map? ?? const <String, dynamic>{});
    MediaInsight? parseInsight(dynamic value) => value is Map
        ? MediaInsight.fromJson(Map<String, dynamic>.from(value))
        : null;
    return CoachingInsight(
      status: json['status'] as String,
      score: json['score'] as int?,
      scoreVersion: json['scoreVersion'] as String?,
      dimensions: (json['dimensions'] as List? ?? const [])
          .map((item) =>
              ScoreDimension.fromJson(Map<String, dynamic>.from(item as Map)))
          .toList(),
      strengths: List<String>.from(json['strengths'] as List? ?? const []),
      focusAreas: List<String>.from(json['focusAreas'] as List? ?? const []),
      nextActions: List<String>.from(json['nextActions'] as List? ?? const []),
      contentStatus: modalities['content'] as String,
      voiceStatus: modalities['voice'] as String,
      nonVerbalStatus: modalities['nonVerbal'] as String,
      voiceInsight: parseInsight(mediaInsights['voice']),
      nonVerbalInsight: parseInsight(mediaInsights['nonVerbal']),
      facialExpressions: json['facialExpressions'] is Map
          ? FacialExpressionInsight.fromJson(
              Map<String, dynamic>.from(json['facialExpressions'] as Map))
          : null,
    );
  }
}

class MediaCapture {
  MediaCapture({
    required this.id,
    required this.modality,
    required this.status,
    required this.createdAt,
    this.analysisStatus,
  });

  final String id;
  final String modality;
  final String status;
  final DateTime createdAt;
  final String? analysisStatus;

  factory MediaCapture.fromJson(Map<String, dynamic> json) {
    final analysis = json['analysis'] is Map
        ? Map<String, dynamic>.from(json['analysis'] as Map)
        : const <String, dynamic>{};
    return MediaCapture(
      id: json['id'] as String,
      modality: json['modality'] as String? ?? 'VIDEO',
      status: json['status'] as String? ?? 'UPLOADING',
      createdAt: DateTime.tryParse(json['createdAt'] as String? ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0),
      analysisStatus: analysis['status'] as String?,
    );
  }
}

class PublicLeaderboardEntry {
  PublicLeaderboardEntry({
    required this.rank,
    required this.id,
    required this.displayName,
    required this.averageScore,
    required this.completedSessions,
  });
  final int rank;
  final String id;
  final String displayName;
  final double averageScore;
  final int completedSessions;

  factory PublicLeaderboardEntry.fromJson(Map<String, dynamic> json) =>
      PublicLeaderboardEntry(
        rank: json['rank'] as int,
        id: json['id'] as String,
        displayName: json['displayName'] as String,
        averageScore: (json['averageScore'] as num).toDouble(),
        completedSessions: json['completedSessions'] as int,
      );
}

class PublicLearnerProfile {
  PublicLearnerProfile({
    required this.id,
    required this.displayName,
    required this.email,
    required this.bio,
    required this.rank,
    required this.averageScore,
    required this.completedSessions,
    required this.cv,
  });
  final String id;
  final String displayName;
  final String? email;
  final String? bio;
  final int? rank;
  final double? averageScore;
  final int completedSessions;
  final PublicCv? cv;

  factory PublicLearnerProfile.fromJson(Map<String, dynamic> json) =>
      PublicLearnerProfile(
        id: json['id'] as String,
        displayName: json['displayName'] as String,
        email: json['email'] as String?,
        bio: json['bio'] as String?,
        rank: json['rank'] as int?,
        averageScore: (json['averageScore'] as num?)?.toDouble(),
        completedSessions: json['completedSessions'] as int? ?? 0,
        cv: json['cv'] == null
            ? null
            : PublicCv.fromJson(Map<String, dynamic>.from(json['cv'] as Map)),
      );
}

class PublicCv {
  PublicCv(
      {required this.filename,
      required this.extractedText,
      required this.updatedAt});
  final String filename;
  final String? extractedText;
  final DateTime updatedAt;

  factory PublicCv.fromJson(Map<String, dynamic> json) => PublicCv(
        filename: json['filename'] as String,
        extractedText: json['extractedText'] as String?,
        updatedAt: DateTime.parse(json['updatedAt'] as String),
      );
}

class Opportunity {
  Opportunity({
    required this.id,
    required this.title,
    required this.description,
    required this.location,
    required this.workplace,
    required this.requiredSkills,
    required this.preferredSkills,
    required this.publishedAt,
    required this.organizationName,
    required this.organizationStatus,
  });
  final String id;
  final String title;
  final String description;
  final String? location;
  final String? workplace;
  final List<String> requiredSkills;
  final List<String> preferredSkills;
  final DateTime? publishedAt;
  final String organizationName;
  final String organizationStatus;

  factory Opportunity.fromJson(Map<String, dynamic> json) {
    final organization = Map<String, dynamic>.from(json['organization'] as Map);
    return Opportunity(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String,
      location: json['location'] as String?,
      workplace: json['workplace'] as String?,
      requiredSkills:
          List<String>.from(json['requiredSkills'] as List? ?? const []),
      preferredSkills:
          List<String>.from(json['preferredSkills'] as List? ?? const []),
      publishedAt: json['publishedAt'] == null
          ? null
          : DateTime.tryParse(json['publishedAt'] as String),
      organizationName: organization['name'] as String,
      organizationStatus: organization['status'] as String,
    );
  }
}

class LearnerApplication {
  LearnerApplication(
      {required this.id,
      required this.opportunityId,
      required this.status,
      required this.createdAt,
      required this.updatedAt,
      required this.title,
      required this.organizationName});
  final String id;
  final String opportunityId;
  final String status;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String title;
  final String organizationName;

  factory LearnerApplication.fromJson(Map<String, dynamic> json) {
    final opportunity = Map<String, dynamic>.from(json['opportunity'] as Map);
    final organization =
        Map<String, dynamic>.from(opportunity['organization'] as Map);
    return LearnerApplication(
      id: json['id'] as String,
      opportunityId: json['opportunityId'] as String,
      status: json['status'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      title: opportunity['title'] as String,
      organizationName: organization['name'] as String,
    );
  }
}

class CvMatchResult {
  CvMatchResult(
      {required this.assessmentId,
      required this.status,
      required this.document,
      required this.score,
      required this.threshold,
      required this.eligibleForInterview,
      required this.matchedRequiredSkills,
      required this.missingRequiredSkills,
      required this.matchedPreferredSkills,
      required this.evidence,
      required this.scoreBreakdown,
      required this.weights,
      required this.methodology,
      this.errorCode});
  final String assessmentId;
  final String status;
  final String? errorCode;
  final DocumentStatus document;
  final double? score;
  final double threshold;
  final bool eligibleForInterview;
  final List<String> matchedRequiredSkills;
  final List<String> missingRequiredSkills;
  final List<String> matchedPreferredSkills;
  final List<CvSkillEvidence> evidence;
  final Map<String, double> scoreBreakdown;
  final Map<String, double> weights;
  final String methodology;
  factory CvMatchResult.fromJson(Map<String, dynamic> json) {
    final rawBreakdown = json['scoreBreakdown'] is Map
        ? Map<String, dynamic>.from(json['scoreBreakdown'] as Map)
        : <String, dynamic>{};
    final rawWeights = json['weights'] is Map
        ? Map<String, dynamic>.from(json['weights'] as Map)
        : rawBreakdown['weights'] is Map
            ? Map<String, dynamic>.from(rawBreakdown['weights'] as Map)
            : <String, dynamic>{};
    final scores = rawBreakdown.entries
        .where((entry) => entry.key != 'weights')
        .where((entry) => entry.value is num)
        .map((entry) => MapEntry(entry.key, (entry.value as num).toDouble()));
    final rawEvidence = json['evidence'] is Map
        ? Map<String, dynamic>.from(json['evidence'] as Map)
        : <String, dynamic>{};
    final evidence = ['required', 'preferred'].expand((key) {
      final items = rawEvidence[key] as List? ?? const [];
      return items.whereType<Map>().map(
          (item) => CvSkillEvidence.fromJson(Map<String, dynamic>.from(item)));
    }).toList();
    return CvMatchResult(
      assessmentId: json['assessmentId'] as String? ?? '',
      status: json['status'] as String? ?? 'SUCCEEDED',
      errorCode: json['errorCode'] as String?,
      document: DocumentStatus.fromJson(
          Map<String, dynamic>.from(json['document'] as Map)),
      score: (json['score'] as num?)?.toDouble(),
      threshold: (json['threshold'] as num).toDouble(),
      eligibleForInterview: json['eligibleForInterview'] as bool,
      matchedRequiredSkills:
          List<String>.from(json['matchedRequiredSkills'] as List? ?? const []),
      missingRequiredSkills:
          List<String>.from(json['missingRequiredSkills'] as List? ?? const []),
      matchedPreferredSkills: List<String>.from(
          json['matchedPreferredSkills'] as List? ?? const []),
      evidence: evidence,
      scoreBreakdown: Map<String, double>.fromEntries(scores),
      weights: rawWeights.map(
          (key, value) => MapEntry(key, value is num ? value.toDouble() : 0.0)),
      methodology: json['methodology'] as String,
    );
  }
}

class CvSkillEvidence {
  const CvSkillEvidence({required this.skill, required this.excerpt});
  final String skill;
  final String excerpt;

  factory CvSkillEvidence.fromJson(Map<String, dynamic> json) =>
      CvSkillEvidence(
        skill: json['skill'] as String? ?? '',
        excerpt: json['excerpt'] as String? ?? '',
      );
}

class PracticeChatMessage {
  const PracticeChatMessage({
    required this.id,
    required this.role,
    required this.text,
    required this.createdAt,
  });
  final String id;
  final String role;
  final String text;
  final DateTime createdAt;

  factory PracticeChatMessage.fromJson(Map<String, dynamic> json) =>
      PracticeChatMessage(
        id: json['id'] as String,
        role: json['role'] as String,
        text: json['text'] as String,
        createdAt: DateTime.tryParse(json['createdAt'] as String? ?? '') ??
            DateTime.now(),
      );
}

class Conversation {
  Conversation(
      {required this.id,
      required this.type,
      required this.applicationId,
      required this.participants,
      required this.preview,
      this.opportunityTitle});
  final String id;
  final String type;
  final String? applicationId;
  final List<ConversationParticipant> participants;
  final MessagePreview? preview;
  final String? opportunityTitle;

  factory Conversation.fromJson(Map<String, dynamic> json) {
    final application = json['application'] is Map
        ? Map<String, dynamic>.from(json['application'] as Map)
        : null;
    final opportunity = application?['opportunity'] is Map
        ? Map<String, dynamic>.from(application!['opportunity'] as Map)
        : null;
    return Conversation(
      id: json['id'] as String,
      type: json['type'] as String? ?? 'DIRECT',
      applicationId: json['applicationId'] as String?,
      participants: (json['participants'] as List? ?? const [])
          .map((item) => ConversationParticipant.fromJson(
              Map<String, dynamic>.from(item as Map)))
          .toList(),
      preview: (json['messages'] as List? ?? const []).isEmpty
          ? null
          : MessagePreview.fromJson(Map<String, dynamic>.from(
              (json['messages'] as List).first as Map)),
      opportunityTitle: opportunity?['title'] as String?,
    );
  }
}

class ConversationParticipant {
  ConversationParticipant({required this.userId, required this.displayName});
  final String userId;
  final String displayName;
  factory ConversationParticipant.fromJson(Map<String, dynamic> json) {
    final user = Map<String, dynamic>.from(json['user'] as Map);
    return ConversationParticipant(
        userId: json['userId'] as String,
        displayName: user['displayName'] as String);
  }
}

class MessagePreview {
  MessagePreview(
      {required this.senderId,
      required this.body,
      required this.createdAt,
      this.readAt,
      this.attachments = const []});
  final String senderId;
  final String body;
  final DateTime createdAt;
  final DateTime? readAt;
  final List<MessageAttachment> attachments;
  factory MessagePreview.fromJson(Map<String, dynamic> json) => MessagePreview(
      senderId: json['senderId'] as String,
      body: json['body'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String),
      readAt: json['readAt'] == null
          ? null
          : DateTime.tryParse(json['readAt'] as String),
      attachments: (json['attachments'] as List? ?? const [])
          .map((item) => MessageAttachment.fromJson(
              Map<String, dynamic>.from(item as Map)))
          .toList());
}

class MessageAttachment {
  const MessageAttachment({required this.url, this.thumbnailUrl});

  final String url;
  final String? thumbnailUrl;

  Map<String, dynamic> toJson() => {
        'type': 'image',
        'url': url,
        if (thumbnailUrl != null) 'thumbnailUrl': thumbnailUrl,
      };

  factory MessageAttachment.fromJson(Map<String, dynamic> json) =>
      MessageAttachment(
        url: json['url'] as String,
        thumbnailUrl: json['thumbnailUrl'] as String?,
      );
}

class ConversationMessage {
  ConversationMessage(
      {required this.id,
      required this.senderId,
      required this.senderName,
      required this.body,
      required this.createdAt,
      this.readAt,
      this.attachments = const []});
  final String id;
  final String senderId;
  final String senderName;
  final String body;
  final DateTime createdAt;
  final DateTime? readAt;
  final List<MessageAttachment> attachments;
  factory ConversationMessage.fromJson(Map<String, dynamic> json) {
    final sender = Map<String, dynamic>.from(json['sender'] as Map);
    return ConversationMessage(
        id: json['id'] as String,
        senderId: json['senderId'] as String,
        senderName: sender['displayName'] as String,
        body: json['body'] as String,
        createdAt: DateTime.parse(json['createdAt'] as String),
        readAt: json['readAt'] == null
            ? null
            : DateTime.tryParse(json['readAt'] as String),
        attachments: (json['attachments'] as List? ?? const [])
            .map((item) => MessageAttachment.fromJson(
                Map<String, dynamic>.from(item as Map)))
            .toList());
  }
}

class AppNotification {
  AppNotification(
      {required this.id,
      required this.type,
      required this.title,
      required this.body,
      required this.readAt,
      required this.createdAt,
      this.data});
  final String id;
  final String type;
  final String title;
  final String body;
  final DateTime? readAt;
  final DateTime createdAt;
  final Map<String, dynamic>? data;

  factory AppNotification.fromJson(Map<String, dynamic> json) =>
      AppNotification(
        id: json['id'] as String,
        type: json['type'] as String,
        title: json['title'] as String,
        body: json['body'] as String,
        readAt: json['readAt'] == null
            ? null
            : DateTime.tryParse(json['readAt'] as String),
        createdAt: DateTime.parse(json['createdAt'] as String),
        data: json['data'] is Map
            ? Map<String, dynamic>.from(json['data'] as Map)
            : null,
      );
}

class RealtimeEvent {
  RealtimeEvent({required this.id, required this.type, required this.data});

  final String? id;
  final String type;
  final Map<String, dynamic> data;

  factory RealtimeEvent.fromSse(
      {String? id, String? type, required String rawData}) {
    final decoded = jsonDecode(rawData);
    final payload = decoded is Map
        ? Map<String, dynamic>.from(decoded)
        : <String, dynamic>{'value': decoded};
    final nested = payload['data'];
    return RealtimeEvent(
      id: id,
      type: type ?? payload['type'] as String? ?? 'realtime.event',
      data: nested is Map ? Map<String, dynamic>.from(nested) : payload,
    );
  }
}

class MediaInsight {
  MediaInsight({
    required this.status,
    required this.reason,
    required this.featureSetVersion,
    required this.confidence,
    this.speakingRateWpm,
    this.pauseRatio,
    this.fillerRate,
    this.eyeContactRatio,
    this.headPoseStability,
    this.expressionRange,
  });
  final String status;
  final String reason;
  final String featureSetVersion;
  final double confidence;
  final double? speakingRateWpm;
  final double? pauseRatio;
  final double? fillerRate;
  final double? eyeContactRatio;
  final double? headPoseStability;
  final double? expressionRange;

  factory MediaInsight.fromJson(Map<String, dynamic> json) => MediaInsight(
        status: json['status'] as String? ?? 'FAILED',
        reason: json['reason'] as String? ?? 'Media analysis is unavailable.',
        featureSetVersion: json['featureSetVersion'] as String? ?? 'unknown',
        confidence: (json['confidence'] as num?)?.toDouble() ?? 0,
        speakingRateWpm: (json['speakingRateWpm'] as num?)?.toDouble(),
        pauseRatio: (json['pauseRatio'] as num?)?.toDouble(),
        fillerRate: (json['fillerRate'] as num?)?.toDouble(),
        eyeContactRatio: (json['eyeContactRatio'] as num?)?.toDouble(),
        headPoseStability: (json['headPoseStability'] as num?)?.toDouble(),
        expressionRange: (json['expressionRange'] as num?)?.toDouble(),
      );
}

class FacialExpressionInsight {
  FacialExpressionInsight({
    required this.distribution,
    required this.sampleCount,
    required this.meanConfidence,
    required this.modelVersion,
  });

  final Map<String, double> distribution;
  final int sampleCount;
  final double meanConfidence;
  final String modelVersion;

  factory FacialExpressionInsight.fromJson(Map<String, dynamic> json) {
    final rawDistribution =
        Map<String, dynamic>.from(json['distribution'] as Map);
    return FacialExpressionInsight(
      distribution: {
        for (final label in const [
          'angry',
          'disgust',
          'fear',
          'happy',
          'sad',
          'surprise',
          'neutral',
        ])
          label: (rawDistribution[label] as num?)?.toDouble() ?? 0,
      },
      sampleCount: json['sampleCount'] as int? ?? 0,
      meanConfidence: (json['meanConfidence'] as num?)?.toDouble() ?? 0,
      modelVersion: json['modelVersion'] as String? ?? 'unknown',
    );
  }

  Map<String, dynamic> toJson() => {
        'distribution': distribution,
        'sampleCount': sampleCount,
        'meanConfidence': meanConfidence,
        'modelVersion': modelVersion,
      };
}

class CoachingSummary {
  CoachingSummary({
    required this.featureSetVersion,
    required this.modelVersion,
    required this.durationMs,
    required this.framesAnalyzed,
    required this.confidence,
    this.voice,
    this.nonVerbal,
    this.facialExpressions,
  });

  final String featureSetVersion;
  final String modelVersion;
  final int durationMs;
  final int framesAnalyzed;
  final double confidence;
  final Map<String, double?>? voice;
  final Map<String, double?>? nonVerbal;
  final FacialExpressionInsight? facialExpressions;

  Map<String, dynamic> toJson() => {
        'featureSetVersion': featureSetVersion,
        'modelVersion': modelVersion,
        'durationMs': durationMs,
        'framesAnalyzed': framesAnalyzed,
        'confidence': confidence,
        'voice': voice,
        'nonVerbal': nonVerbal,
        'facialExpressions': facialExpressions?.toJson(),
      };

  factory CoachingSummary.fromJson(Map<String, dynamic> json) {
    Map<String, double?>? parse(dynamic value) => value is Map
        ? value.map(
            (key, item) => MapEntry(key.toString(), (item as num?)?.toDouble()))
        : null;
    return CoachingSummary(
      featureSetVersion: json['featureSetVersion'] as String? ?? 'unknown',
      modelVersion: json['modelVersion'] as String? ?? 'unknown',
      durationMs: json['durationMs'] as int? ?? 0,
      framesAnalyzed: json['framesAnalyzed'] as int? ?? 0,
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0,
      voice: parse(json['voice']),
      nonVerbal: parse(json['nonVerbal']),
      facialExpressions: json['facialExpressions'] is Map
          ? FacialExpressionInsight.fromJson(
              Map<String, dynamic>.from(json['facialExpressions'] as Map))
          : null,
    );
  }
}

class SessionAnswer {
  SessionAnswer(
      {required this.id,
      required this.questionId,
      required this.response,
      required this.revision,
      required this.answeredAt});
  final String id;
  final String questionId;
  final String response;
  final int revision;
  final DateTime answeredAt;

  factory SessionAnswer.fromJson(Map<String, dynamic> json) => SessionAnswer(
        id: json['id'] as String,
        questionId: json['questionId'] as String,
        response: json['response'] as String,
        revision: json['revision'] as int? ?? 1,
        answeredAt: DateTime.tryParse(json['answeredAt'] as String? ?? '') ??
            DateTime.now(),
      );
}

class PracticeSession {
  PracticeSession(
      {required this.id,
      required this.status,
      required this.currentQuestionOrder,
      required this.questionSet,
      this.createdAt,
      this.answers = const [],
      this.coachingSummary,
      this.coachingStatus = 'PENDING',
      this.featureSetVersion,
      this.deviceModelVersion,
      this.evaluation,
      this.aiRuns = const []});
  final String id;
  final DateTime? createdAt;
  final String status;
  final int currentQuestionOrder;
  final QuestionSet questionSet;
  final List<SessionAnswer> answers;
  final CoachingSummary? coachingSummary;
  final String coachingStatus;
  final String? featureSetVersion;
  final String? deviceModelVersion;
  final PracticeEvaluation? evaluation;
  final List<PracticeAiRun> aiRuns;
  PracticeSession copyWith(
          {int? currentQuestionOrder,
          String? status,
          List<SessionAnswer>? answers,
          CoachingSummary? coachingSummary,
          String? coachingStatus,
          PracticeEvaluation? evaluation,
          List<PracticeAiRun>? aiRuns}) =>
      PracticeSession(
          id: id,
          createdAt: createdAt,
          status: status ?? this.status,
          currentQuestionOrder:
              currentQuestionOrder ?? this.currentQuestionOrder,
          questionSet: questionSet,
          answers: answers ?? this.answers,
          coachingSummary: coachingSummary ?? this.coachingSummary,
          coachingStatus: coachingStatus ?? this.coachingStatus,
          featureSetVersion: featureSetVersion,
          deviceModelVersion: deviceModelVersion,
          evaluation: evaluation ?? this.evaluation,
          aiRuns: aiRuns ?? this.aiRuns);
  factory PracticeSession.fromJson(Map<String, dynamic> json) =>
      PracticeSession(
          id: json['id'] as String,
          createdAt: DateTime.tryParse(json['createdAt'] as String? ?? ''),
          status: json['status'] as String,
          currentQuestionOrder: json['currentQuestionOrder'] as int,
          questionSet: QuestionSet.fromJson(
              Map<String, dynamic>.from(json['questionSet'] as Map)),
          answers: (json['answers'] as List? ?? const [])
              .whereType<Map>()
              .map((item) =>
                  SessionAnswer.fromJson(Map<String, dynamic>.from(item)))
              .toList(),
          coachingSummary: json['coachingSummary'] is Map
              ? CoachingSummary.fromJson(
                  Map<String, dynamic>.from(json['coachingSummary'] as Map))
              : null,
          coachingStatus: json['coachingStatus'] as String? ?? 'PENDING',
          featureSetVersion: json['featureSetVersion'] as String?,
          deviceModelVersion: json['deviceModelVersion'] as String?,
          evaluation: json['evaluation'] is Map
              ? PracticeEvaluation.fromJson(
                  Map<String, dynamic>.from(json['evaluation'] as Map))
              : null,
          aiRuns: (json['aiRuns'] as List? ?? const [])
              .whereType<Map>()
              .map((item) =>
                  PracticeAiRun.fromJson(Map<String, dynamic>.from(item)))
              .toList());
}

class AnswerSave {
  AnswerSave({
    required this.answer,
    required this.revision,
    required this.currentQuestionOrder,
  });
  final SessionAnswer answer;
  final int revision;
  final int currentQuestionOrder;
  factory AnswerSave.fromJson(Map<String, dynamic> json) {
    final answer = SessionAnswer.fromJson(
      Map<String, dynamic>.from(json['answer'] as Map),
    );
    return AnswerSave(
      answer: answer,
      revision: answer.revision,
      currentQuestionOrder:
          (json['session'] as Map)['currentQuestionOrder'] as int,
    );
  }
}

class ApiClient {
  ApiClient({String? baseUrl, http.Client? client})
      : baseUrl = baseUrl ?? _resolveBaseUrl(),
        _http = client ?? http.Client();
  final String baseUrl;
  final http.Client _http;
  Session? _session;
  Future<Session>? _refreshInFlight;
  void Function(Session session)? onSessionRefreshed;

  Session? get currentSession => _session;

  void setSession(Session? session) => _session = session;

  static String _resolveBaseUrl() {
    const configured = String.fromEnvironment('API_BASE_URL');
    if (configured.isNotEmpty) {
      if (defaultTargetPlatform == TargetPlatform.android &&
          configured.contains('localhost')) {
        return 'http://10.0.2.2:3000/api/v1';
      }
      return configured;
    }
    const cloudflareApi =
        'https://interview-mobile-edge-api.doanda22.workers.dev/api/v1';
    return cloudflareApi;
  }

  Future<dynamic> _request(String path,
      {String? token,
      String method = 'GET',
      Map<String, dynamic>? body}) async {
    try {
      return await _requestOnce(path, token: token, method: method, body: body);
    } on ApiException catch (exception) {
      final canRecover = exception.statusCode == 401 &&
          token != null &&
          path != '/auth/refresh' &&
          _session != null;
      if (!canRecover) rethrow;
      if (_session!.accessToken != token) {
        return _requestOnce(path,
            token: _session!.accessToken, method: method, body: body);
      }
      final refreshed = await _refreshSession();
      return _requestOnce(path,
          token: refreshed.accessToken, method: method, body: body);
    }
  }

  Future<dynamic> _requestOnce(String path,
      {String? token,
      String method = 'GET',
      Map<String, dynamic>? body}) async {
    final headers = <String, String>{'Accept': 'application/json'};
    if (body != null) headers['Content-Type'] = 'application/json';
    if (token != null) headers['Authorization'] = 'Bearer $token';
    final request = http.Request(method, Uri.parse('$baseUrl$path'))
      ..headers.addAll(headers);
    if (body != null) request.body = jsonEncode(body);
    final response = await _http.send(request);
    final text = await response.stream.bytesToString();
    dynamic json = <String, dynamic>{};
    if (text.isNotEmpty) {
      try {
        json = jsonDecode(text);
      } catch (_) {}
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final message = json is Map ? json['message'] : null;
      throw ApiException(
          message is List
              ? message.join(', ')
              : message?.toString() ?? 'Request failed',
          response.statusCode);
    }
    return json;
  }

  Stream<RealtimeEvent> realtimeEvents(String token) {
    final controller = StreamController<RealtimeEvent>();
    WebSocketChannel? channel;
    StreamSubscription<dynamic>? socketSubscription;
    Timer? reconnectTimer;
    Timer? heartbeatTimer;
    var stopped = false;
    var failures = 0;
    late Future<void> Function() connect;

    void scheduleReconnect() {
      if (stopped || reconnectTimer != null) return;
      heartbeatTimer?.cancel();
      heartbeatTimer = null;
      final activeSubscription = socketSubscription;
      socketSubscription = null;
      if (activeSubscription != null) {
        unawaited(activeSubscription.cancel());
      }
      final activeChannel = channel;
      channel = null;
      if (activeChannel != null) {
        unawaited(activeChannel.sink.close());
      }
      failures += 1;
      final seconds = math.min(30, 1 << math.min(failures - 1, 5));
      reconnectTimer = Timer(Duration(seconds: seconds), () {
        reconnectTimer = null;
        unawaited(connect());
      });
    }

    connect = () async {
      if (stopped) return;
      try {
        final currentToken = _session?.accessToken ?? token;
        final ticketResponse = Map<String, dynamic>.from(
          await _request('/realtime/ticket',
              token: currentToken, method: 'POST', body: const {}) as Map,
        );
        if (stopped) return;
        final base = Uri.parse(baseUrl);
        final basePath = base.path.replaceFirst(RegExp(r'/+$'), '');
        final socketUri = base.replace(
          scheme: base.scheme == 'https' ? 'wss' : 'ws',
          path: '$basePath/realtime/socket',
          queryParameters: {'ticket': ticketResponse['ticket'] as String},
        );
        final candidate = WebSocketChannel.connect(socketUri);
        await candidate.ready.timeout(const Duration(seconds: 15));
        if (stopped) {
          await candidate.sink.close();
          return;
        }

        channel = candidate;
        failures = 0;
        controller.add(RealtimeEvent(
            id: null, type: 'realtime.connected', data: const {}));
        heartbeatTimer?.cancel();
        heartbeatTimer = Timer.periodic(const Duration(seconds: 25), (_) {
          try {
            candidate.sink.add('ping');
          } catch (_) {
            scheduleReconnect();
          }
        });
        socketSubscription = candidate.stream.listen(
          (message) {
            if (message == 'pong' || message is! String) return;
            try {
              final payload =
                  Map<String, dynamic>.from(jsonDecode(message) as Map);
              final data = payload['data'] is Map
                  ? Map<String, dynamic>.from(payload['data'] as Map)
                  : <String, dynamic>{};
              final type = payload['type'] as String?;
              if (type != null) {
                controller.add(RealtimeEvent(
                  id: payload['id']?.toString(),
                  type: type,
                  data: data,
                ));
              }
            } catch (_) {
              // Ignore malformed pushes and keep the connection alive.
            }
          },
          onError: (Object error, StackTrace stackTrace) {
            debugPrint('Realtime WebSocket disconnected: $error');
            scheduleReconnect();
          },
          onDone: scheduleReconnect,
          cancelOnError: true,
        );
      } on ApiException catch (exception) {
        if (stopped) return;
        final status = exception.statusCode;
        if (status != null && status >= 400 && status < 500 && status != 429) {
          controller.addError(exception);
          await controller.close();
          return;
        }
        debugPrint('Realtime ticket request failed: $exception');
        scheduleReconnect();
      } on Exception catch (exception) {
        if (stopped) return;
        debugPrint('Realtime connection unavailable: $exception');
        scheduleReconnect();
      }
    };

    controller.onCancel = () {
      stopped = true;
      reconnectTimer?.cancel();
      heartbeatTimer?.cancel();
      unawaited(socketSubscription?.cancel());
      unawaited(channel?.sink.close());
      socketSubscription = null;
      channel = null;
    };

    unawaited(connect());
    return controller.stream;
  }

  Future<Session> _refreshSession() {
    final existing = _refreshInFlight;
    if (existing != null) return existing;
    final refreshToken = _session?.refreshToken;
    if (refreshToken == null || refreshToken.isEmpty) {
      return Future<Session>.error(
          ApiException('Session expired. Please sign in again.', 401));
    }
    final future = _requestOnce('/auth/refresh',
        method: 'POST', body: {'refreshToken': refreshToken}).then((json) {
      final refreshed = Session.fromJson(json as Map<String, dynamic>);
      _session = refreshed;
      onSessionRefreshed?.call(refreshed);
      return refreshed;
    });
    _refreshInFlight = future;
    return future.whenComplete(() => _refreshInFlight = null);
  }

  Future<Session> login(String email, String password) async {
    final normalizedEmail = email.trim().toLowerCase();
    final challenge = Map<String, dynamic>.from(await _request(
        '/auth/challenge',
        method: 'POST',
        body: {'email': normalizedEmail}) as Map);
    final verifier = await _derivePasswordVerifier(
        password, challenge['salt'] as String,
        iterations: challenge['iterations'] as int? ?? 600000);
    final proof = await _createLoginProof(
      verifier,
      '${challenge['challengeId']}.${challenge['nonce']}.$normalizedEmail',
    );
    return Session.fromJson(
        await _request('/auth/login', method: 'POST', body: {
      'email': normalizedEmail,
      'challengeId': challenge['challengeId'],
      'proof': proof,
    }));
  }

  Future<TranslationCatalog> translationCatalog(String locale) async =>
      TranslationCatalog.fromJson(Map<String, dynamic>.from(
          await _request('/i18n/catalog?locale=${Uri.encodeComponent(locale)}')
              as Map));
  Future<void> register({
    required String email,
    required String password,
    required String displayName,
  }) async {
    final normalizedEmail = email.trim().toLowerCase();
    final salt =
        List<int>.generate(16, (_) => math.Random.secure().nextInt(256));
    final saltEncoded = _encodeBase64Url(salt);
    final verifier = await _derivePasswordVerifier(password, saltEncoded,
        iterations: 600000);
    await _request('/auth/register', method: 'POST', body: {
      'email': normalizedEmail,
      'salt': saltEncoded,
      'verifier': verifier,
      'displayName': displayName,
    });
  }

  Future<String> _derivePasswordVerifier(String password, String salt,
      {required int iterations}) async {
    final algorithm = cryptography.Pbkdf2.hmacSha256(
      iterations: iterations,
      bits: 256,
    );
    final key = await algorithm.deriveKeyFromPassword(
      password: password,
      nonce: _decodeBase64Url(salt),
    );
    return _encodeBase64Url(await key.extractBytes());
  }

  Future<String> _createLoginProof(String verifier, String message) async {
    final mac = await cryptography.Hmac.sha256().calculateMac(
      utf8.encode(message),
      secretKey: cryptography.SecretKey(_decodeBase64Url(verifier)),
    );
    return _encodeBase64Url(mac.bytes);
  }

  String _encodeBase64Url(List<int> bytes) =>
      base64Url.encode(bytes).replaceAll('=', '');

  List<int> _decodeBase64Url(String value) =>
      base64Url.decode(base64Url.normalize(value));

  Future<String> extractPdfText(List<int> bytes, {String? sourcePath}) async {
    if (bytes.isEmpty || bytes.length > 20 * 1024 * 1024) {
      throw ApiException('PDF must be between 1 byte and 20 MiB');
    }
    File? temporaryFile;
    var pdfFile = sourcePath == null ? null : File(sourcePath);
    if (pdfFile == null || !await pdfFile.exists()) {
      final directory = await getTemporaryDirectory();
      temporaryFile = File(
          '${directory.path}/interview-${DateTime.now().microsecondsSinceEpoch}.pdf');
      await temporaryFile.writeAsBytes(bytes, flush: true);
      pdfFile = temporaryFile;
    }
    try {
      var text = '';
      try {
        final document = await PDFDoc.fromFile(pdfFile);
        text = (await document.text).trim();
      } catch (_) {
        // Some scanned PDFs have no text layer. Try local on-device OCR below.
      }
      if (text.length < 10) text = await _recognizeScannedPdf(bytes);
      text = text.trim();
      if (text.length < 10) {
        throw ApiException(
            'Không nhận dạng được chữ trong PDF. Hãy chọn bản rõ nét hơn hoặc PDF có thể chọn/copy văn bản.');
      }
      return text.length > 200000 ? text.substring(0, 200000) : text;
    } finally {
      if (temporaryFile != null && await temporaryFile.exists()) {
        await temporaryFile.delete();
      }
    }
  }

  Future<String> _recognizeScannedPdf(List<int> bytes) async {
    PdfDocument? document;
    TextRecognizer? recognizer;
    try {
      document = await PdfDocument.openData(Uint8List.fromList(bytes));
      if (document.pagesCount > 100) {
        throw ApiException(
            'PDF scan có quá nhiều trang để nhận dạng trên thiết bị (tối đa 100 trang).');
      }
      recognizer = TextRecognizer(script: TextRecognitionScript.latin);
      final directory = await getTemporaryDirectory();
      final pages = <String>[];
      for (var number = 1; number <= document.pagesCount; number += 1) {
        final page = await document.getPage(number);
        try {
          final largestSide = math.max(page.width, page.height);
          final scale = math.min(2.0, 2400 / largestSide);
          final image = await page.render(
            width: page.width * scale,
            height: page.height * scale,
            format: PdfPageImageFormat.jpeg,
            backgroundColor: '#FFFFFF',
            quality: 88,
          );
          if (image == null) continue;
          final imageFile = File(
              '${directory.path}/interview-ocr-${DateTime.now().microsecondsSinceEpoch}-$number.jpg');
          try {
            await imageFile.writeAsBytes(image.bytes, flush: true);
            final recognized = await recognizer
                .processImage(InputImage.fromFilePath(imageFile.path));
            final pageText = recognized.text.trim();
            if (pageText.isNotEmpty) pages.add(pageText);
          } finally {
            if (await imageFile.exists()) await imageFile.delete();
          }
        } finally {
          await page.close();
        }
      }
      return pages.join('\n\n');
    } finally {
      await recognizer?.close();
      await document?.close();
    }
  }

  Future<UserProfile> me(String token) async =>
      UserProfile.fromJson(await _request('/me', token: token));
  Future<UserProfile> updateProfile(String token,
          {String? displayName, String? phone, String? bio}) async =>
      UserProfile.fromJson(
          await _request('/me', token: token, method: 'PATCH', body: {
        if (displayName != null) 'displayName': displayName,
        if (phone != null) 'phone': phone,
        if (bio != null) 'bio': bio,
      }));
  Future<UserSettings> settings(String token) async =>
      UserSettings.fromJson(await _request('/me/settings', token: token));
  Future<UserSettings> updateSettings(String token,
          {bool? publicEmail,
          bool? publicBio,
          bool? publicCv,
          bool? allowRecruiterMessages,
          bool? researchDataConsent,
          bool? geminiTextConsent,
          bool? facialScoringConsent}) async =>
      UserSettings.fromJson(
          await _request('/me/settings', token: token, method: 'PATCH', body: {
        if (publicEmail != null) 'publicEmail': publicEmail,
        if (publicBio != null) 'publicBio': publicBio,
        if (publicCv != null) 'publicCv': publicCv,
        if (allowRecruiterMessages != null)
          'allowRecruiterMessages': allowRecruiterMessages,
        if (researchDataConsent != null)
          'researchDataConsent': researchDataConsent,
        if (geminiTextConsent != null) 'geminiTextConsent': geminiTextConsent,
        if (facialScoringConsent != null)
          'facialScoringConsent': facialScoringConsent,
      }));
  Future<DocumentUpload> createUpload(String token,
          {required String filename,
          required int size,
          String kind = 'CV'}) async =>
      DocumentUpload.fromJson(await _request('/documents/upload-url',
          token: token,
          method: 'POST',
          body: {
            'kind': kind,
            'filename': filename,
            'mime': 'application/pdf',
            'size': size
          }));
  Future<List<DocumentStatus>> documents(String token) async =>
      (await _request('/documents', token: token) as List<dynamic>)
          .map((item) =>
              DocumentStatus.fromJson(Map<String, dynamic>.from(item as Map)))
          .toList();
  Future<void> uploadBytes(DocumentUpload upload, List<int> bytes) async {
    final response = await _http.put(Uri.parse(upload.uploadUrl),
        headers: {'Content-Type': 'application/pdf'}, body: bytes);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException('The PDF could not be uploaded');
    }
  }

  Future<DocumentStatus> completeDocument(String token, String id,
          {required String extractedText}) async =>
      DocumentStatus.fromJson(await _request('/documents/$id/complete',
          token: token,
          method: 'POST',
          body: {'extractedText': extractedText}));
  Future<DocumentStatus> document(String token, String id) async =>
      DocumentStatus.fromJson(await _request('/documents/$id', token: token));
  Future<void> deleteDocument(String token, String id) async {
    await _request('/documents/$id', token: token, method: 'DELETE');
  }

  Future<QuestionSet> generateQuestionSet(String token,
          {required String documentId,
          required String title,
          int questionCount = 5,
          String mode = 'INTERVIEW',
          String language = 'vi',
          int durationSeconds = 900}) async =>
      QuestionSet.fromJson(await _request('/question-sets/generate',
          token: token,
          method: 'POST',
          body: {
            'documentId': documentId,
            'title': title,
            'questionCount': questionCount,
            'mode': mode,
            'language': language,
            'durationSeconds': durationSeconds,
          }));
  Future<QuestionSet> questionSet(String token, String id) async =>
      QuestionSet.fromJson(await _request('/question-sets/$id', token: token));
  Future<QuestionSet> publishQuestionSet(String token, String id) async =>
      QuestionSet.fromJson(await _request('/question-sets/$id/publish',
          token: token, method: 'POST', body: {}));
  Future<PracticeSession> startPractice(
          String token, String questionSetId) async =>
      PracticeSession.fromJson(await _request('/practice/sessions',
          token: token,
          method: 'POST',
          body: {'questionSetId': questionSetId}));
  Future<PracticeSession> practice(String token, String id) async =>
      PracticeSession.fromJson(
          await _request('/practice/sessions/$id', token: token));
  Future<PracticeSession> saveCoachingSummary(
          String token, String sessionId, CoachingSummary summary,
          {required String idempotencyKey}) async =>
      PracticeSession.fromJson(await _request(
          '/practice/sessions/$sessionId/coaching-summary',
          token: token,
          method: 'POST',
          body: {
            ...summary.toJson(),
            'idempotencyKey': idempotencyKey,
          }));
  Future<List<PracticeSession>> history(String token) async {
    final json = await _request('/practice/sessions', token: token);
    return (json as List)
        .map((item) =>
            PracticeSession.fromJson(Map<String, dynamic>.from(item as Map)))
        .toList();
  }

  Future<AnswerSave> saveAnswer(
          String token, String sessionId, String questionId,
          {required String response,
          required int revision,
          required String idempotencyKey}) async =>
      AnswerSave.fromJson(await _request(
          '/practice/sessions/$sessionId/answers/$questionId',
          token: token,
          method: 'PUT',
          body: {
            'response': response,
            'revision': revision,
            'idempotencyKey': idempotencyKey
          }));
  Future<PracticeSession> completePractice(
          String token, String sessionId) async =>
      PracticeSession.fromJson(await _request(
          '/practice/sessions/$sessionId/complete',
          token: token,
          method: 'POST',
          body: {}));
  Future<PracticeSession> cancelPractice(
          String token, String sessionId) async =>
      PracticeSession.fromJson(await _request(
          '/practice/sessions/$sessionId/cancel',
          token: token,
          method: 'POST',
          body: {}));
  Future<PracticeSession> evaluatePractice(
      String token, String sessionId) async {
    return PracticeSession.fromJson(await _request(
        '/practice/sessions/$sessionId/evaluate',
        token: token,
        method: 'POST',
        body: {}));
  }

  Future<MediaUploadResponse> createMediaUpload(String token, String sessionId,
          {required int size,
          String mime = 'video/mp4',
          String consentVersion = 'media-consent.v1',
          bool retainRawMedia = false}) async =>
      MediaUploadResponse.fromJson(await _request(
          '/practice/sessions/$sessionId/media',
          token: token,
          method: 'POST',
          body: {
            'modality': 'VIDEO',
            'mime': mime,
            'size': size,
            'consentVersion': consentVersion,
            'retainRawMedia': retainRawMedia,
          }));
  Future<void> uploadMediaBytes(
      MediaUploadResponse upload, Uint8List bytes, String mime) async {
    final response = await _http.put(Uri.parse(upload.uploadUrl),
        headers: {'Content-Type': mime}, body: bytes);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException('The practice video could not be uploaded');
    }
  }

  Future<void> completeMediaUpload(
      String token, String sessionId, String captureId, Uint8List bytes) async {
    final checksum = sha256.convert(bytes).toString();
    await _request('/practice/sessions/$sessionId/media/$captureId/complete',
        token: token, method: 'POST', body: {'sha256': checksum});
  }

  Future<List<MediaCapture>> mediaCaptures(
      String token, String sessionId) async {
    final json =
        await _request('/practice/sessions/$sessionId/media', token: token);
    return (json as List)
        .map((item) =>
            MediaCapture.fromJson(Map<String, dynamic>.from(item as Map)))
        .toList();
  }

  Future<CoachingInsight> coaching(String token, String sessionId) async =>
      CoachingInsight.fromJson(await _request(
          '/practice/sessions/$sessionId/coaching',
          token: token));
  Future<List<PublicLeaderboardEntry>> publicLeaderboard(String token) async {
    final json = await _request('/leaderboard?limit=50', token: token);
    return (json as List)
        .map((item) => PublicLeaderboardEntry.fromJson(
            Map<String, dynamic>.from(item as Map)))
        .toList();
  }

  Future<PublicLearnerProfile> publicLearnerProfile(
          String token, String id) async =>
      PublicLearnerProfile.fromJson(Map<String, dynamic>.from(
          await _request('/leaderboard/$id', token: token) as Map));

  Future<List<Opportunity>> opportunities(String token,
      {String search = ''}) async {
    final query = search.trim().isEmpty
        ? ''
        : '&search=${Uri.encodeQueryComponent(search.trim())}';
    final json = await _request('/opportunities?limit=50$query', token: token);
    return (json as List)
        .map((item) =>
            Opportunity.fromJson(Map<String, dynamic>.from(item as Map)))
        .toList();
  }

  Future<List<LearnerApplication>> myApplications(String token) async {
    final json =
        await _request('/opportunities/applications/mine', token: token);
    return (json as List)
        .map((item) =>
            LearnerApplication.fromJson(Map<String, dynamic>.from(item as Map)))
        .toList();
  }

  Future<void> applyToOpportunity(String token, String opportunityId) async {
    await _request('/opportunities/$opportunityId/apply',
        token: token, method: 'POST', body: {});
  }

  Future<CvMatchResult> matchOpportunityCv(
      String token, String opportunityId, String documentId) async {
    var result = CvMatchResult.fromJson(Map<String, dynamic>.from(
        await _request('/opportunities/$opportunityId/match-cv',
            token: token,
            method: 'POST',
            body: {'documentId': documentId}) as Map));
    for (var attempt = 0;
        attempt < 30 &&
            (result.status == 'QUEUED' || result.status == 'RUNNING');
        attempt += 1) {
      await Future<void>.delayed(const Duration(seconds: 1));
      result = await cvMatchStatus(token, opportunityId, result.assessmentId);
    }
    return result;
  }

  Future<CvMatchResult> cvMatchStatus(
          String token, String opportunityId, String assessmentId) async =>
      CvMatchResult.fromJson(Map<String, dynamic>.from(await _request(
          '/opportunities/$opportunityId/match-cv/$assessmentId',
          token: token) as Map));

  Future<List<PracticeChatMessage>> practiceChatMessages(
      String token, String sessionId) async {
    final json = await _request('/practice/sessions/$sessionId/chat/messages',
        token: token);
    final messages = (json as Map)['messages'] as List? ?? const [];
    return messages
        .whereType<Map>()
        .map((item) =>
            PracticeChatMessage.fromJson(Map<String, dynamic>.from(item)))
        .toList();
  }

  Future<List<PracticeChatMessage>> sendPracticeChatMessage(
      String token, String sessionId, String message,
      {required String idempotencyKey}) async {
    final json = await _request('/practice/sessions/$sessionId/chat/messages',
        token: token,
        method: 'POST',
        body: {'message': message, 'idempotencyKey': idempotencyKey});
    final messages = (json as Map)['messages'] as List? ?? const [];
    return messages
        .whereType<Map>()
        .map((item) =>
            PracticeChatMessage.fromJson(Map<String, dynamic>.from(item)))
        .toList();
  }

  Future<void> deletePracticeChat(String token, String sessionId) async {
    await _request('/practice/sessions/$sessionId/chat',
        token: token, method: 'DELETE');
  }

  Future<List<Conversation>> conversations(String token) async {
    final json = await _request('/conversations', token: token);
    return (json as List)
        .map((item) =>
            Conversation.fromJson(Map<String, dynamic>.from(item as Map)))
        .toList();
  }

  Future<List<ConversationMessage>> messages(
      String token, String conversationId,
      {DateTime? since}) async {
    final query = since == null
        ? ''
        : '?since=${Uri.encodeQueryComponent(since.toUtc().toIso8601String())}';
    final json = await _request('/conversations/$conversationId/messages$query',
        token: token);
    return (json as List)
        .map((item) => ConversationMessage.fromJson(
            Map<String, dynamic>.from(item as Map)))
        .toList();
  }

  Future<ConversationMessage> sendMessage(
          String token, String conversationId, String body,
          {List<MessageAttachment> attachments = const []}) async =>
      ConversationMessage.fromJson(Map<String, dynamic>.from(await _request(
          '/conversations/$conversationId/messages',
          token: token,
          method: 'POST',
          body: {
            'body': body,
            'attachments': attachments.map((item) => item.toJson()).toList(),
          }) as Map));

  Future<MessageAttachment> uploadConversationImage(
    String token,
    String conversationId, {
    required String filename,
    required List<int> bytes,
  }) async {
    try {
      return await _uploadConversationImageOnce(
        token,
        conversationId,
        filename: filename,
        bytes: bytes,
      );
    } on ApiException catch (exception) {
      final canRecover = exception.statusCode == 401 && _session != null;
      if (!canRecover) rethrow;
      final nextToken = _session!.accessToken != token
          ? _session!.accessToken
          : (await _refreshSession()).accessToken;
      return _uploadConversationImageOnce(
        nextToken,
        conversationId,
        filename: filename,
        bytes: bytes,
      );
    }
  }

  Future<MessageAttachment> _uploadConversationImageOnce(
    String token,
    String conversationId, {
    required String filename,
    required List<int> bytes,
  }) async {
    final request = http.MultipartRequest(
      'POST',
      Uri.parse('$baseUrl/conversations/$conversationId/images'),
    )
      ..headers['Accept'] = 'application/json'
      ..headers['Authorization'] = 'Bearer $token'
      ..files.add(http.MultipartFile.fromBytes(
        'image',
        bytes,
        filename: filename,
      ));
    final streamed = await _http.send(request);
    final response = await http.Response.fromStream(streamed);
    dynamic json = <String, dynamic>{};
    if (response.body.isNotEmpty) {
      try {
        json = jsonDecode(response.body);
      } catch (_) {}
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final message = json is Map ? json['message'] : null;
      throw ApiException(
          message?.toString() ?? 'Image upload failed', response.statusCode);
    }
    return MessageAttachment.fromJson(Map<String, dynamic>.from(json as Map));
  }

  Future<void> markConversationRead(String token, String conversationId) async {
    await _request('/conversations/$conversationId/read',
        token: token, method: 'PATCH');
  }

  Future<NotificationFeed> notifications(String token) async {
    final json = Map<String, dynamic>.from(
        await _request('/notifications', token: token) as Map);
    return NotificationFeed(
      items: (json['items'] as List? ?? const [])
          .map((item) =>
              AppNotification.fromJson(Map<String, dynamic>.from(item as Map)))
          .toList(),
      unreadCount: json['unreadCount'] as int? ?? 0,
    );
  }

  Future<void> markNotificationRead(String token, String id) async {
    await _request('/notifications/$id/read', token: token, method: 'PATCH');
  }

  Future<void> markAllNotificationsRead(String token) async {
    await _request('/notifications/read-all', token: token, method: 'PATCH');
  }

  Future<void> registerPushToken(String token,
      {required String accessToken, required String platform}) async {
    await _request('/push-tokens',
        token: accessToken,
        method: 'PUT',
        body: {'token': token, 'platform': platform});
  }

  Future<void> unregisterPushToken(String token,
      {required String accessToken}) async {
    await _request('/push-tokens/unregister',
        token: accessToken, method: 'POST', body: {'token': token});
  }

  Future<void> logout(Session session) async {
    try {
      await _request('/auth/logout',
          method: 'POST', body: {'refreshToken': session.refreshToken});
    } catch (_) {}
  }

  void dispose() => _http.close();
}

class NotificationFeed {
  const NotificationFeed({required this.items, required this.unreadCount});
  final List<AppNotification> items;
  final int unreadCount;
}

class MediaUploadResponse {
  MediaUploadResponse(
      {required this.captureId,
      required this.uploadUrl,
      required this.expiresIn,
      required this.status});
  final String captureId;
  final String uploadUrl;
  final int expiresIn;
  final String status;
  factory MediaUploadResponse.fromJson(Map<String, dynamic> json) =>
      MediaUploadResponse(
          captureId: json['captureId'] as String,
          uploadUrl: json['uploadUrl'] as String,
          expiresIn: json['expiresIn'] as int,
          status: json['status'] as String);
}
