-- Paso manual futuro:
-- 1. Ejecutar antes `node scripts/prepare-commerce-codes.mjs`
-- 2. Verificar que no existan duplicados:
--    SELECT "commerceCode", COUNT(*)
--    FROM "Commerce"
--    WHERE "commerceCode" IS NOT NULL AND BTRIM("commerceCode") <> ''
--    GROUP BY "commerceCode"
--    HAVING COUNT(*) > 1;
-- 3. Solo si la consulta anterior no devuelve filas, aplicar:

CREATE UNIQUE INDEX IF NOT EXISTS "Commerce_commerceCode_key"
ON "Commerce"("commerceCode")
WHERE "commerceCode" IS NOT NULL AND BTRIM("commerceCode") <> '';
