-- CreateEnum
CREATE TYPE "ApiKeyMode" AS ENUM ('LIVE', 'SANDBOX');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'BILLING_PLAN_UPDATED';
ALTER TYPE "AuditAction" ADD VALUE 'BILLING_PAYMENT_PROCESSED';
ALTER TYPE "AuditAction" ADD VALUE 'SANDBOX_API_KEY_CREATED';

-- AlterTable
ALTER TABLE "ApiKey" ADD COLUMN     "mode" "ApiKeyMode" NOT NULL DEFAULT 'LIVE';

-- CreateTable
CREATE TABLE "BillingPlan" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "status" TEXT NOT NULL DEFAULT 'active',
    "envelopeQuota" INTEGER NOT NULL DEFAULT 50,
    "envelopesUsed" INTEGER NOT NULL DEFAULT 0,
    "apiKeyQuota" INTEGER NOT NULL DEFAULT 2,
    "userQuota" INTEGER NOT NULL DEFAULT 5,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currentPeriodEnd" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingInvoice" (
    "id" UUID NOT NULL,
    "billingPlanId" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "description" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingPlan_tenantId_key" ON "BillingPlan"("tenantId");

-- CreateIndex
CREATE INDEX "BillingPlan_tenantId_idx" ON "BillingPlan"("tenantId");

-- CreateIndex
CREATE INDEX "BillingPlan_plan_idx" ON "BillingPlan"("plan");

-- CreateIndex
CREATE INDEX "BillingInvoice_tenantId_idx" ON "BillingInvoice"("tenantId");

-- CreateIndex
CREATE INDEX "BillingInvoice_billingPlanId_idx" ON "BillingInvoice"("billingPlanId");

-- CreateIndex
CREATE INDEX "BillingInvoice_status_idx" ON "BillingInvoice"("status");

-- CreateIndex
CREATE INDEX "ApiKey_tenantId_mode_idx" ON "ApiKey"("tenantId", "mode");

-- AddForeignKey
ALTER TABLE "BillingPlan" ADD CONSTRAINT "BillingPlan_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingInvoice" ADD CONSTRAINT "BillingInvoice_billingPlanId_fkey" FOREIGN KEY ("billingPlanId") REFERENCES "BillingPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
