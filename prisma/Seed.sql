SET NOCOUNT ON;

DECLARE @CommercePending UNIQUEIDENTIFIER = NEWID();
DECLARE @CommerceApproved UNIQUEIDENTIFIER = NEWID();
DECLARE @CommerceRejected UNIQUEIDENTIFIER = NEWID();

INSERT INTO dbo.Commerce (id, nit, businessName, legalRep, businessLine, redescuentoPct, status, onboardingStep, createdAt, updatedAt)
VALUES
  (@CommercePending,  '900111222-3', 'Comercio Pendiente S.A.S', 'Laura Gómez',   'Retail',          0.06, 'PENDING',  'DOCS_UPLOADED',      SYSUTCDATETIME(), SYSUTCDATETIME()),
  (@CommerceApproved, '900333444-5', 'Comercio Aprobado S.A.S',  'Carlos Pérez', 'Gas & Services',  0.04, 'APPROVED', 'MANAGER_APPROVED',   SYSUTCDATETIME(), SYSUTCDATETIME()),
  (@CommerceRejected, '900555666-7', 'Comercio Rechazado S.A.S', 'Ana Martínez', 'Services',        0.08, 'REJECTED', 'DOCS_UPLOADED',      SYSUTCDATETIME(), SYSUTCDATETIME());

