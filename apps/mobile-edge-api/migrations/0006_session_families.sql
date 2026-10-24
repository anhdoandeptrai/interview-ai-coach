ALTER TABLE sessions ADD COLUMN family_id TEXT;

-- Existing access and refresh tokens created by one login share a timestamp.
-- Each login inserted ACCESS before REFRESH in one transaction. Rank each kind
-- independently so same-millisecond logins remain separate session families.
WITH ranked_sessions AS (
  SELECT token_hash, user_id, kind, created_at,
    ROW_NUMBER() OVER (PARTITION BY user_id, kind, created_at ORDER BY rowid) AS family_number
  FROM sessions
  WHERE family_id IS NULL
)
UPDATE sessions
SET family_id = 'legacy:' || sessions.user_id || ':' || sessions.created_at || ':' || (
  SELECT family_number FROM ranked_sessions WHERE ranked_sessions.token_hash = sessions.token_hash
)
WHERE family_id IS NULL;

CREATE INDEX sessions_family_idx ON sessions(family_id, revoked_at, expires_at);
