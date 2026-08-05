BEGIN;

ALTER TABLE "Commerce"
ADD COLUMN IF NOT EXISTS "financialEntity" TEXT NOT NULL DEFAULT 'ALCANOS';

ALTER TABLE "Sale"
ADD COLUMN IF NOT EXISTS "financialEntity" TEXT NOT NULL DEFAULT 'ALCANOS';

UPDATE "Sale" s
SET "financialEntity" = COALESCE(NULLIF(btrim(c."financialEntity"), ''), 'ALCANOS')
FROM "Commerce" c
WHERE s."commerceId" = c."id"
  AND (s."financialEntity" IS NULL OR btrim(s."financialEntity") = '' OR s."financialEntity" = 'ALCANOS');

COMMIT;

