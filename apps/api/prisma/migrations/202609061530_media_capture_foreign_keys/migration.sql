ALTER TABLE "media_captures"
  ADD CONSTRAINT "media_captures_owner_id_fkey"
  FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "media_captures"
  ADD CONSTRAINT "media_captures_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
