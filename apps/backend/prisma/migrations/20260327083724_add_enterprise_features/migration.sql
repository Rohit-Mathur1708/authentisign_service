-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'USER_PASSWORD_RESET_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_PASSWORD_RESET_COMPLETED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_MFA_ENROLLED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_MFA_VERIFIED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_MFA_DISABLED';
ALTER TYPE "AuditAction" ADD VALUE 'USER_MFA_RECOVERY_USED';
ALTER TYPE "AuditAction" ADD VALUE 'TENANT_SUSPENDED';
ALTER TYPE "AuditAction" ADD VALUE 'TENANT_ACTIVATED';
ALTER TYPE "AuditAction" ADD VALUE 'TENANT_SECURITY_POLICY_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'TEMPLATE_UNARCHIVED';
ALTER TYPE "AuditAction" ADD VALUE 'ENVELOPE_FINALIZED';
ALTER TYPE "AuditAction" ADD VALUE 'DOCUMENT_FINALIZED';
ALTER TYPE "AuditAction" ADD VALUE 'CERTIFICATE_GENERATED';
ALTER TYPE "AuditAction" ADD VALUE 'APPROVAL_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'APPROVAL_COMPLETED';
ALTER TYPE "AuditAction" ADD VALUE 'APPROVAL_REJECTED';
ALTER TYPE "AuditAction" ADD VALUE 'WEBHOOK_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'WEBHOOK_TEST_SENT';
ALTER TYPE "AuditAction" ADD VALUE 'API_KEY_ROTATED';
ALTER TYPE "AuditAction" ADD VALUE 'SUPER_ADMIN_TENANT_ACTION';
ALTER TYPE "AuditAction" ADD VALUE 'EMAIL_TEMPLATE_UPDATED';

-- AlterEnum
ALTER TYPE "RenderingMode" ADD VALUE 'BUILDER';

-- AlterTable
ALTER TABLE "EnvelopeRecipient" ADD COLUMN     "approvalComment" TEXT,
ADD COLUMN     "approvalStatus" TEXT,
ADD COLUMN     "approvedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "mfaSecret" TEXT;

-- CreateTable
CREATE TABLE "TenantSecurityPolicy" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "mfaRequired" BOOLEAN NOT NULL DEFAULT false,
    "mfaRequiredForAdmin" BOOLEAN NOT NULL DEFAULT false,
    "sessionTimeoutMins" INTEGER NOT NULL DEFAULT 480,
    "passwordMinLength" INTEGER NOT NULL DEFAULT 8,
    "passwordRequireUpper" BOOLEAN NOT NULL DEFAULT true,
    "passwordRequireLower" BOOLEAN NOT NULL DEFAULT true,
    "passwordRequireNumber" BOOLEAN NOT NULL DEFAULT true,
    "passwordRequireSpecial" BOOLEAN NOT NULL DEFAULT false,
    "maxLoginAttempts" INTEGER NOT NULL DEFAULT 5,
    "lockoutDurationMins" INTEGER NOT NULL DEFAULT 30,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TenantSecurityPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MfaEnrollment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'TOTP',
    "secret" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "recoveryCodes" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MfaEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailTemplate" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "bodyText" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TenantSecurityPolicy_tenantId_key" ON "TenantSecurityPolicy"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE INDEX "PasswordResetToken_tokenHash_idx" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");

-- CreateIndex
CREATE INDEX "MfaEnrollment_userId_idx" ON "MfaEnrollment"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MfaEnrollment_userId_method_key" ON "MfaEnrollment"("userId", "method");

-- CreateIndex
CREATE INDEX "EmailTemplate_tenantId_idx" ON "EmailTemplate"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplate_tenantId_category_key" ON "EmailTemplate"("tenantId", "category");

-- CreateIndex
CREATE INDEX "User_isSuperAdmin_idx" ON "User"("isSuperAdmin");

-- AddForeignKey
ALTER TABLE "TenantSecurityPolicy" ADD CONSTRAINT "TenantSecurityPolicy_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MfaEnrollment" ADD CONSTRAINT "MfaEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailTemplate" ADD CONSTRAINT "EmailTemplate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
