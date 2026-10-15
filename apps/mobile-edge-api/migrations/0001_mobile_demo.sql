PRAGMA foreign_keys = ON;

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  phone TEXT,
  bio TEXT,
  roles_json TEXT NOT NULL DEFAULT '["LEARNER"]',
  password_salt TEXT NOT NULL,
  password_verifier TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'SYSTEM',
  notifications_enabled INTEGER NOT NULL DEFAULT 1,
  default_duration_seconds INTEGER NOT NULL DEFAULT 900,
  public_email INTEGER NOT NULL DEFAULT 1,
  public_bio INTEGER NOT NULL DEFAULT 1,
  public_cv INTEGER NOT NULL DEFAULT 1,
  allow_recruiter_messages INTEGER NOT NULL DEFAULT 1,
  research_data_consent INTEGER NOT NULL DEFAULT 0,
  research_consent_version TEXT,
  research_consented_at TEXT,
  gemini_text_consent INTEGER NOT NULL DEFAULT 0,
  gemini_text_consent_version TEXT,
  gemini_text_consented_at TEXT,
  facial_scoring_consent INTEGER NOT NULL DEFAULT 0,
  facial_scoring_consent_version TEXT,
  facial_scoring_consented_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE auth_challenges (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  nonce TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX auth_challenges_expiry_idx ON auth_challenges(expires_at);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('ACCESS', 'REFRESH')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions(user_id, kind, expires_at);

CREATE TABLE upload_tokens (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL,
  target_kind TEXT NOT NULL CHECK (target_kind IN ('DOCUMENT', 'MEDIA')),
  expected_size INTEGER NOT NULL,
  mime TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX upload_tokens_expiry_idx ON upload_tokens(expires_at);

CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'CV',
  object_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT,
  extraction_status TEXT NOT NULL DEFAULT 'UPLOADING',
  extracted_text TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX documents_owner_idx ON documents(owner_id, created_at DESC);

CREATE TABLE question_sets (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'INTERVIEW',
  language TEXT NOT NULL DEFAULT 'vi',
  duration_seconds INTEGER NOT NULL DEFAULT 900,
  status TEXT NOT NULL DEFAULT 'GENERATING',
  generation_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX question_sets_owner_idx ON question_sets(owner_id, created_at DESC);

CREATE TABLE questions (
  id TEXT PRIMARY KEY,
  question_set_id TEXT NOT NULL REFERENCES question_sets(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'MEDIUM',
  question_order INTEGER NOT NULL,
  source_page INTEGER,
  source_section TEXT,
  UNIQUE(question_set_id, question_order)
);

CREATE TABLE practice_sessions (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_set_id TEXT NOT NULL REFERENCES question_sets(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
  current_question_order INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  coaching_summary_json TEXT,
  coaching_status TEXT NOT NULL DEFAULT 'PENDING',
  coaching_idempotency_key TEXT UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX practice_sessions_owner_idx ON practice_sessions(owner_id, created_at DESC);

CREATE TABLE session_answers (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
  response TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  answered_at TEXT NOT NULL,
  UNIQUE(session_id, question_id)
);
CREATE TABLE answer_mutations (
  session_id TEXT NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  answer_id TEXT NOT NULL REFERENCES session_answers(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY(session_id, idempotency_key)
);

CREATE TABLE practice_evaluations (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL UNIQUE REFERENCES practice_sessions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  score INTEGER,
  feedback_json TEXT,
  error_code TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE media_captures (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
  modality TEXT NOT NULL DEFAULT 'VIDEO',
  object_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT,
  status TEXT NOT NULL DEFAULT 'UPLOADING',
  consent_version TEXT NOT NULL,
  consented_at TEXT NOT NULL,
  retain_raw_media INTEGER NOT NULL DEFAULT 0,
  analysis_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX media_captures_session_idx ON media_captures(session_id, created_at DESC);

CREATE TABLE cv_assessments (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  score REAL,
  result_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE opportunities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT,
  workplace TEXT,
  required_skills_json TEXT NOT NULL DEFAULT '[]',
  preferred_skills_json TEXT NOT NULL DEFAULT '[]',
  organization_name TEXT NOT NULL,
  organization_status TEXT NOT NULL DEFAULT 'VERIFIED',
  status TEXT NOT NULL DEFAULT 'PUBLISHED',
  published_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX opportunities_status_idx ON opportunities(status, published_at DESC);

CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id),
  learner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'APPLIED',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(opportunity_id, learner_id)
);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  application_id TEXT UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  opportunity_title TEXT,
  recruiter_name TEXT NOT NULL DEFAULT 'Recruitment team',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_read_at TEXT
);
CREATE INDEX conversations_learner_idx ON conversations(learner_id, updated_at DESC);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);
CREATE INDEX messages_conversation_idx ON messages(conversation_id, created_at);

CREATE TABLE practice_chat_messages (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
  idempotency_key TEXT,
  role TEXT NOT NULL CHECK(role IN ('USER', 'ASSISTANT')),
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(session_id, idempotency_key, role)
);
CREATE INDEX practice_chat_session_idx ON practice_chat_messages(session_id, created_at);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data_json TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX notifications_user_idx ON notifications(user_id, created_at DESC);

CREATE TABLE realtime_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX realtime_events_user_idx ON realtime_events(user_id, id);
