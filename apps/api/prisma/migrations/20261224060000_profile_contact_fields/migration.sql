-- Extra profile contact fields stored as columns, backfilled from existing JSON.
ALTER TABLE "profiles" ADD COLUMN "phone" TEXT;
ALTER TABLE "profiles" ADD COLUMN "location" TEXT;
ALTER TABLE "profiles" ADD COLUMN "linkedin_url" TEXT;
ALTER TABLE "profiles" ADD COLUMN "portfolio_url" TEXT;
ALTER TABLE "profiles" ADD COLUMN "headline" TEXT;

UPDATE "profiles"
SET
  "phone" = NULLIF(BTRIM(COALESCE("data"->'identity'->>'phone', '')), ''),
  "location" = NULLIF(BTRIM(COALESCE("data"->'identity'->>'location', '')), ''),
  "linkedin_url" = NULLIF(
    BTRIM(
      COALESCE(
        "data"->'identity'->>'linkedIn',
        "data"->'identity'->>'linkedin',
        ''
      )
    ),
    ''
  ),
  "portfolio_url" = NULLIF(BTRIM(COALESCE("data"->'identity'->>'portfolio', '')), ''),
  "headline" = NULLIF(BTRIM(COALESCE("data"->'identity'->>'headline', '')), '');
