-- CreateEnum
CREATE TYPE "MediaModality" AS ENUM ('AUDIO', 'VIDEO');

-- CreateEnum
CREATE TYPE "MediaCaptureStatus" AS ENUM ('UPLOADING', 'UPLOADED', 'ANALYZING', 'ANALYZED', 'FAILED', 'DELETED');

-- CreateTable
CREATE TABLE "media_captures" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "modality" "MediaModality" NOT NULL,
    "object_key" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT,
    "status" "MediaCaptureStatus" NOT NULL DEFAULT 'UPLOADING',
    "consent_version" TEXT NOT NULL,
    "consented_at" TIMESTAMP(3) NOT NULL,
    "retain_raw_media" BOOLEAN NOT NULL DEFAULT false,
    "analysis" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "media_captures_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "media_captures_owner_id_created_at_idx" ON "media_captures"("owner_id", "created_at");

-- CreateIndex
CREATE INDEX "media_captures_session_id_modality_created_at_idx" ON "media_captures"("session_id", "modality", "created_at");

-- AddForeignKey
ALTER TABLE "media_captures" ADD CONSTRAINT "media_captures_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_captures" ADD CONSTRAINT "media_captures_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
