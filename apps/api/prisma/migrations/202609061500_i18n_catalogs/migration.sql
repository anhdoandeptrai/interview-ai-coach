CREATE TABLE "translation_catalogs" (
    "id" UUID NOT NULL,
    "locale" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "entries" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "translation_catalogs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "translation_catalogs_locale_key" ON "translation_catalogs"("locale");
CREATE INDEX "translation_catalogs_is_active_locale_idx" ON "translation_catalogs"("is_active", "locale");
