export type Role = 'LEARNER' | 'RECRUITER' | 'UNIVERSITY_ADMIN';

export type Health = {
  status: string;
  service: string;
  version: string;
  timestamp: string;
};

export type UserProfile = {
  id: string;
  email: string;
  displayName: string;
  phone: string | null;
  bio: string | null;
  avatarObjectKey: string | null;
  roles: string[];
  emailVerified: boolean;
};

export type Session = {
  accessToken: string;
  refreshToken: string;
  user: Pick<UserProfile, 'id' | 'email' | 'displayName' | 'roles'>;
};

export type TranslationEntries = Record<string, string>;
export type TranslationCatalog = {
  locale: string;
  name: string;
  version: number;
  entries: TranslationEntries;
  updatedAt?: string;
  publishedAt?: string | null;
  requestedLocale?: string;
  fallback?: boolean;
};
export type TranslationCatalogSummary = Omit<TranslationCatalog, 'entries'> & { keyCount: number; isActive: boolean };

export type UserSettings = {
  id: string;
  userId: string;
  theme: 'system' | 'light' | 'dark';
  notificationsEnabled: boolean;
  defaultDurationSeconds: number;
  publicEmail: boolean;
  publicBio: boolean;
  publicCv: boolean;
  allowRecruiterMessages: boolean;
  researchDataConsent: boolean;
  researchConsentVersion: string | null;
  researchConsentedAt: string | null;
  geminiTextConsent: boolean;
  geminiTextConsentVersion: string | null;
  geminiTextConsentedAt: string | null;
  facialScoringConsent: boolean;
  facialScoringConsentVersion: string | null;
  facialScoringConsentedAt: string | null;
};

export type DocumentKind = 'CV' | 'JOB_DESCRIPTION' | 'PRESENTATION';
export type DocumentStatus = 'UPLOADED' | 'PROCESSING' | 'READY' | 'FAILED';

export type DocumentUpload = {
  documentId: string;
  objectKey: string;
  uploadUrl: string;
  expiresIn: number;
  status: DocumentStatus;
};

export type OrganizationStatus = 'PENDING' | 'VERIFIED' | 'SUSPENDED';
export type RecruiterAccountStatus = 'PENDING' | 'ACTIVE';
export type RecruiterAccount = {
  id: string;
  email: string;
  displayName: string;
  status: RecruiterAccountStatus;
  createdAt: string;
};
export type OpportunityStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type ApplicationStatus = 'APPLIED' | 'SHORTLISTED' | 'REJECTED' | 'WITHDRAWN';
export type Organization = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
};
export type Opportunity = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  workplace: string | null;
  status?: OpportunityStatus;
  requiredSkills: string[];
  preferredSkills: string[];
  requiredWeight: number;
  preferredWeight: number;
  contextWeight: number;
  matchThreshold: number;
  publishedAt: string | null;
  organization: Pick<Organization, 'id' | 'name' | 'slug' | 'status'>;
};
export type UpdateOpportunityInput = Partial<Pick<Opportunity, 'title' | 'description' | 'location' | 'workplace' | 'requiredSkills' | 'preferredSkills' | 'requiredWeight' | 'preferredWeight' | 'contextWeight' | 'matchThreshold'>>;
export type OpportunityApplication = {
  id: string;
  opportunityId: string;
  learnerId: string;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
};
export type LearnerApplication = OpportunityApplication & {
  opportunity: { id: string; title: string; organization: { id: string; name: string } };
};
export type CvMatchResult = {
  assessmentId: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
  errorCode: string | null;
  document: { id: string; filename: string; extractionStatus: DocumentStatus };
  opportunity: { id: string; title: string; organization: { id: string; name: string } };
  score: number | null;
  threshold: number;
  eligibleForInterview: boolean;
  matchedRequiredSkills: string[];
  missingRequiredSkills: string[];
  matchedPreferredSkills: string[];
  evidence: { required: { skill: string; excerpt: string }[]; preferred: { skill: string; excerpt: string }[]; context?: { skill: string; excerpt: string }[] };
  scoreBreakdown: { requiredSkills: number; preferredSkills: number; roleContext: number; weights: { requiredSkills: number; preferredSkills: number; roleContext: number } };
  weights: { requiredSkills: number; preferredSkills: number; roleContext: number };
  configuredWeights: { requiredSkills: number; preferredSkills: number; roleContext: number };
  methodology: string;
};

export type PracticeChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
};
export type PublicLearnerProfile = {
  id: string;
  displayName: string;
  email: string | null;
  bio: string | null;
  rank: number | null;
  averageScore: number | null;
  completedSessions: number;
  cv: { id: string; filename: string; extractedText: string | null; updatedAt: string } | null;
};

export type RecruiterPracticeEvidence = {
  sessionId: string;
  mode: PracticeMode;
  title: string;
  durationSeconds: number;
  completedAt: string;
  score: number | null;
  evaluationStatus: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | null;
  evaluatedAt: string | null;
  feedback: {
    summary: string | null;
    strengths: string[];
    improvements: string[];
  } | null;
  media: Array<{
    modality: 'AUDIO' | 'VIDEO';
    status: 'UPLOADING' | 'UPLOADED' | 'ANALYZING' | 'ANALYZED' | 'FAILED';
    analysisStatus: string | null;
    confidence: number | null;
  }>;
};

export type RecruiterApplication = OpportunityApplication & {
  rank: number;
  learner: { id: string; displayName: string; email: string | null; bio: string | null; allowRecruiterMessages: boolean };
  practiceSummary: { completedSessions: number; evaluatedSessions: number; averageScore: number | null; bestScore: number | null };
  practiceEvidence: RecruiterPracticeEvidence[];
  readinessScore: number | null;
  compatibilityScore: number | null;
  scoreBreakdown: { requiredSkills: number; preferredSkills: number; roleContext: number; weights: { requiredSkills: number; preferredSkills: number; roleContext: number } } | null;
  matchingSkills: string[];
  requiredSkills: string[];
  matchThreshold: number;
  cv: { id: string; filename: string; extractedText: string | null; updatedAt: string } | null;
};

export type ConversationType = 'APPLICATION' | 'DIRECT';
export type Conversation = {
  id: string;
  type: ConversationType;
  applicationId: string | null;
  createdAt: string;
  updatedAt: string;
  participants: Array<{ userId: string; user: { id: string; displayName: string } }>;
  messages: Array<{ id: string; senderId: string; body: string; createdAt: string; readAt: string | null; attachments?: MessageAttachment[] }>;
  application?: { id: string; status: ApplicationStatus; opportunity: { id: string; title: string; organization: { name: string } } } | null;
};
export type MessageAttachment = { type: 'image'; url: string; thumbnailUrl?: string };
export type Message = { id: string; conversationId: string; senderId: string; body: string; createdAt: string; readAt: string | null; attachments?: MessageAttachment[]; sender: { id: string; displayName: string } };
export type NotificationType = 'MESSAGE' | 'APPLICATION_STATUS' | 'APPLICATION_CREATED' | 'ORGANIZATION_STATUS' | 'PRACTICE_READY' | 'SYSTEM' | 'WELCOME';
export type Notification = { id: string; userId: string; type: NotificationType; title: string; body: string; data: Record<string, unknown> | null; readAt: string | null; createdAt: string };
export type AuditLog = { id: string; actorId: string | null; action: string; target: string | null; requestId: string | null; result: string | null; metadata: Record<string, unknown> | null; createdAt: string; actor?: { id: string; email: string; displayName: string } | null };

export type Document = {
  id: string;
  ownerId: string;
  kind: DocumentKind;
  objectKey: string;
  filename: string;
  mime: string;
  size: number;
  sha256: string | null;
  extractionStatus: DocumentStatus;
  extractedText: string | null;
  extractedPages?: Array<{ page: number; text: string }> | null;
  failureCode: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuestionSetStatus = 'DRAFT' | 'GENERATING' | 'READY' | 'PUBLISHED' | 'FAILED' | 'ARCHIVED';
export type PracticeSessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type PracticeMode = 'INTERVIEW' | 'PRESENTATION';

export type Question = {
  id: string;
  prompt: string;
  category: string;
  difficulty: QuestionDifficulty;
  order: number;
  sourcePage?: number | null;
  sourceSection?: string | null;
};

export type QuestionSet = {
  id: string;
  ownerId: string;
  documentId: string | null;
  title: string;
  status: QuestionSetStatus;
  mode: PracticeMode;
  durationSeconds: number;
  version: number;
  generationError?: string | null;
  generatedAt?: string | null;
  questions: Question[];
};

export type SessionAnswer = {
  id: string;
  questionId: string;
  response: string;
  revision: number;
  answeredAt: string;
};

export type CoachingStatus = 'PENDING' | 'READY' | 'INSUFFICIENT_DATA' | 'FAILED';
export type FacialExpressionSummary = {
  distribution: Record<'angry' | 'disgust' | 'fear' | 'happy' | 'sad' | 'surprise' | 'neutral', number>;
  sampleCount: number;
  meanConfidence: number;
  modelVersion: string;
};
export type CoachingSummary = {
  featureSetVersion: string;
  modelVersion: string;
  durationMs: number;
  framesAnalyzed: number;
  confidence: number;
  voice?: { speakingRateWpm?: number | null; pauseRatio?: number | null; fillerRate?: number | null } | null;
  nonVerbal?: { eyeContactRatio?: number | null; headPoseStability?: number | null; expressionRange?: number | null } | null;
  facialExpressions?: FacialExpressionSummary | null;
};

export type PracticeSession = {
  id: string;
  ownerId: string;
  questionSetId: string;
  createdAt: string;
  status: PracticeSessionStatus;
  currentQuestionOrder: number;
  questionSet: QuestionSet;
  answers: SessionAnswer[];
  coachingSummary?: CoachingSummary | null;
  coachingStatus?: CoachingStatus;
  featureSetVersion?: string | null;
  deviceModelVersion?: string | null;
  evaluation?: PracticeEvaluation | null;
};

export type PracticeEvaluation = {
  id: string;
  ownerId: string;
  sessionId: string;
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';
  score: number | null;
  feedback: {
    provider?: string;
    modelVersion?: string;
    scoreVersion?: string;
    breakdown?: Array<{ key: string; label: string; score: number; weight: number; evidence: string }>;
    summary?: string;
    strengths?: string[];
    improvements?: string[];
    confidence?: number;
    scoreComposition?: {
      contentWeight: number;
      deliveryWeight: number;
      targetContentWeight?: number;
      targetDeliveryWeight?: number;
      contentScore: number;
      deliveryScore: number | null;
      finalScore: number;
      status: 'READY' | 'INSUFFICIENT_DATA';
    };
  } | null;
  errorCode?: string | null;
  completedAt?: string | null;
};

export type ScoreDimension = { key: string; label: string; score: number; weight: number; evidence: string };

export type CoachingInsight = {
  sessionId: string;
  status: 'PENDING' | 'READY' | 'FAILED';
  score: number | null;
  scoreVersion: string | null;
  dimensions: ScoreDimension[];
  strengths: string[];
  focusAreas: string[];
  nextActions: string[];
  modalities: {
    content: 'PENDING' | 'READY';
    voice: 'PENDING' | 'INSUFFICIENT_DATA' | 'READY';
    nonVerbal: 'PENDING' | 'INSUFFICIENT_DATA' | 'READY';
  };
  mediaInsights: {
    voice: VoiceMediaInsight | null;
    nonVerbal: NonVerbalMediaInsight | null;
  };
  facialExpressions: FacialExpressionSummary | null;
};

export type VoiceMediaInsight = {
  status: 'READY' | 'INSUFFICIENT_DATA' | 'FAILED';
  reason: string;
  featureSetVersion: string;
  confidence: number;
  speakingRateWpm: number | null;
  pauseRatio: number | null;
  fillerRate: number | null;
};

export type NonVerbalMediaInsight = {
  status: 'READY' | 'INSUFFICIENT_DATA' | 'FAILED';
  reason: string;
  featureSetVersion: string;
  confidence: number;
  eyeContactRatio: number | null;
  headPoseStability: number | null;
  expressionRange: number | null;
};

export type MediaModality = 'AUDIO' | 'VIDEO';
export type MediaCaptureStatus = 'UPLOADING' | 'UPLOADED' | 'ANALYZING' | 'ANALYZED' | 'FAILED' | 'DELETED';
export type MediaUpload = {
  captureId: string;
  uploadUrl: string;
  expiresIn: number;
  status: MediaCaptureStatus;
  modality: MediaModality;
  consentVersion: string;
};
export type MediaCapture = {
  id: string;
  sessionId: string;
  modality: MediaModality;
  mime: string;
  size: number;
  status: MediaCaptureStatus;
  consentVersion: string;
  consentedAt: string;
  retainRawMedia: boolean;
  analysis: MediaAnalysis | null;
  createdAt: string;
  updatedAt: string;
};
export type MediaAnalysis = {
  status: 'READY' | 'INSUFFICIENT_DATA' | 'FAILED';
  reason: string;
  featureSetVersion: string;
  confidence: number;
  provider?: string;
  modelVersion?: string;
  modality?: MediaModality;
  voice: { speakingRateWpm: number | null; pauseRatio: number | null; fillerRate: number | null } | null;
  nonVerbal: { eyeContactRatio: number | null; headPoseStability: number | null; expressionRange: number | null } | null;
};

export type AnalyticsOverview = {
  activeLearners: number;
  completedSessions: number;
  documentsProcessed: number;
  evaluationsSucceeded: number;
  averageScore: number | null;
  mediaCaptures: number;
  mediaAnalyzed: number;
  coachingSessions: number;
  coachingReady: number;
  aiRuns: number;
  aiFailures: number;
  aiAverageLatencyMs: number | null;
  aiCostMicros: number | null;
  researchExamples: number;
  mediaLabelQueueSize: number;
};

export type AnalyticsActivityPoint = {
  date: string;
  completedSessions: number;
  evaluationsSucceeded: number;
  averageScore: number | null;
};

export type AdminLearner = {
  id: string;
  displayName: string;
  email: string;
  createdAt: string;
  lastActiveAt: string;
  sessions: number;
  completedSessions: number;
  averageScore: number | null;
  bestScore: number | null;
  confidence: number | null;
  mediaCaptures: number;
  analyzedMedia: number;
  mediaReadiness: 'PENDING' | 'INSUFFICIENT_DATA' | 'READY';
  coachingStatus: CoachingStatus;
};

export type LeaderboardEntry = AdminLearner & { rank: number };

export type PublicLeaderboardEntry = {
  rank: number;
  id: string;
  displayName: string;
  averageScore: number;
  completedSessions: number;
};
