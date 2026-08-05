PRAGMA foreign_keys=off;

ALTER TABLE "Commerce" ADD COLUMN "financialEntity" TEXT NOT NULL DEFAULT 'ALCANOS';
ALTER TABLE "Sale" ADD COLUMN "financialEntity" TEXT NOT NULL DEFAULT 'ALCANOS';

UPDATE "Sale"
SET "financialEntity" = COALESCE(
  (
    SELECT COALESCE(NULLIF(trim("Commerce"."financialEntity"), ''), 'ALCANOS')
    FROM "Commerce"
    WHERE "Commerce"."id" = "Sale"."commerceId"
  ),
  'ALCANOS'
)
WHERE "financialEntity" IS NULL OR trim("financialEntity") = '' OR "financialEntity" = 'ALCANOS';

PRAGMA foreign_keys=on;

