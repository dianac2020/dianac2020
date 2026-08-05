PRAGMA foreign_keys=off;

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

