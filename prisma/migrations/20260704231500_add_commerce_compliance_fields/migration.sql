ALTER TABLE "Commerce"
ADD COLUMN "rejectionReason" TEXT,
ADD COLUMN "rejectedAt" TIMESTAMP(3);

ALTER TABLE "Commerce"
ALTER COLUMN "onboardingStep" SET DEFAULT 'LEGAL_VALIDATION';

UPDATE "Commerce"
SET "onboardingStep" = 'LEGAL_VALIDATION'
WHERE "onboardingStep" IN ('REGISTERED', 'DOCS_UPLOADED');

UPDATE "Commerce"
SET "onboardingStep" = 'FIELD_VALIDATION'
WHERE "onboardingStep" = 'COMPLIANCE_APPROVED';

UPDATE "Commerce"
SET "rejectedAt" = COALESCE("updatedAt", NOW())
WHERE "status" = 'REJECTED'
  AND "rejectedAt" IS NULL;
