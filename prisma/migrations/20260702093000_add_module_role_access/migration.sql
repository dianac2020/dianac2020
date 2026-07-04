-- CreateTable
CREATE TABLE "ModuleRoleAccess" (
    "id" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModuleRoleAccess_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModuleRoleAccess_moduleKey_role_key" ON "ModuleRoleAccess"("moduleKey", "role");
