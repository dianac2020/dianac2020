BEGIN;

UPDATE "Commerce"
SET "advisorOwnerId" = (
  SELECT u."id"
  FROM "User" u
  WHERE u."name" = 'Lucia Vidal P.'
    AND u."active" = true
  ORDER BY u."updatedAt" DESC, u."createdAt" DESC
  LIMIT 1
)
WHERE "businessName" = 'Comercio Activado Historico S.A.S';

UPDATE "Sale" s
SET "advisorOwnerId" = c."advisorOwnerId"
FROM "Commerce" c
JOIN "User" u ON u."id" = c."advisorOwnerId"
WHERE s."commerceId" = c."id"
  AND (
    s."advisorOwnerId" IS NULL
    OR btrim(COALESCE(s."advisorOwnerId", '')) = ''
    OR s."advisorOwnerId" = 'Sin asignar'
  )
  AND c."advisorOwnerId" IS NOT NULL
  AND u."active" = true;

COMMIT;
