PRAGMA foreign_keys = ON;

CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'SUSPENDED')),
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX organizations_status_idx ON organizations(status, created_at DESC);

CREATE TABLE organization_members (
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'OWNER',
  created_at TEXT NOT NULL,
  PRIMARY KEY (organization_id, user_id)
);
CREATE INDEX organization_members_user_idx ON organization_members(user_id, created_at DESC);

ALTER TABLE opportunities ADD COLUMN organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL;
ALTER TABLE opportunities ADD COLUMN created_by TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE opportunities ADD COLUMN required_weight INTEGER NOT NULL DEFAULT 70;
ALTER TABLE opportunities ADD COLUMN preferred_weight INTEGER NOT NULL DEFAULT 20;
ALTER TABLE opportunities ADD COLUMN context_weight INTEGER NOT NULL DEFAULT 10;
ALTER TABLE opportunities ADD COLUMN match_threshold INTEGER NOT NULL DEFAULT 60;
ALTER TABLE opportunities ADD COLUMN updated_at TEXT;
CREATE INDEX opportunities_organization_idx ON opportunities(organization_id, updated_at DESC);

ALTER TABLE conversations ADD COLUMN recruiter_id TEXT REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE conversations ADD COLUMN recruiter_last_read_at TEXT;
CREATE INDEX conversations_recruiter_idx ON conversations(recruiter_id, updated_at DESC);

CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target TEXT,
  request_id TEXT,
  result TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX audit_logs_created_idx ON audit_logs(created_at DESC);
CREATE INDEX audit_logs_action_idx ON audit_logs(action, created_at DESC);

CREATE TABLE translation_catalogs (
  locale TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  entries_json TEXT NOT NULL DEFAULT '{}',
  is_active INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);
