ALTER TABLE "Commerce"
ADD COLUMN "commerceCode" TEXT,
ADD COLUMN "complianceDecision" TEXT,
ADD COLUMN "complianceReviewedById" TEXT,
ADD COLUMN "complianceReviewedAt" TIMESTAMP(3),
ADD COLUMN "contractUrl" TEXT,
ADD COLUMN "activatedById" TEXT,
ADD COLUMN "activatedAt" TIMESTAMP(3);

DO $$
DECLARE
  next_sequence INTEGER;
  commerce_record RECORD;
BEGIN
  SELECT COALESCE(MAX(CASE
    WHEN "commerceCode" ~ '^COM-[0-9]+$' THEN SUBSTRING("commerceCode" FROM 5)::INTEGER
    ELSE 0
  END), 0)
  INTO next_sequence
  FROM "Commerce";

  FOR commerce_record IN
    SELECT "id"
    FROM "Commerce"
    WHERE "commerceCode" IS NULL OR BTRIM("commerceCode") = ''
    ORDER BY "createdAt" ASC, "id" ASC
  LOOP
    next_sequence := next_sequence + 1;

    UPDATE "Commerce"
    SET "commerceCode" = 'COM-' || LPAD(next_sequence::TEXT, 3, '0')
    WHERE "id" = commerce_record."id";
  END LOOP;
END $$;

CREATE INDEX "Commerce_commerceCode_idx" ON "Commerce"("commerceCode");

ALTER TABLE "Commerce"
ADD CONSTRAINT "Commerce_complianceReviewedById_fkey"
FOREIGN KEY ("complianceReviewedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Commerce"
ADD CONSTRAINT "Commerce_activatedById_fkey"
FOREIGN KEY ("activatedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
