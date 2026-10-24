ALTER TABLE users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'ACTIVE'
  CHECK (account_status IN ('PENDING', 'ACTIVE'));

CREATE INDEX users_account_status_created_idx ON users(account_status, created_at DESC);
