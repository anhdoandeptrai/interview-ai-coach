PRAGMA foreign_keys = ON;

CREATE TABLE ai_runs (
  id TEXT PRIMARY KEY,
  owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  task TEXT NOT NULL CHECK (task IN ('generate_questions', 'evaluate_practice', 'practice_chat', 'match_cv', 'analyze_media')),
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('SUCCEEDED', 'FAILED')),
  input_tokens INTEGER,
  output_tokens INTEGER,
  latency_ms INTEGER NOT NULL CHECK (latency_ms >= 0),
  cost_micros INTEGER,
  error_code TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ai_runs_created_status_idx ON ai_runs(created_at DESC, status);
CREATE INDEX ai_runs_task_created_idx ON ai_runs(task, created_at DESC);
