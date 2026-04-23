/*
  Warnings:

  - A unique constraint covering the columns `[stripeInvoiceId]` on the table `BillingInvoice` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[stripeCustomerId]` on the table `BillingPlan` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "BillingInvoice" ADD COLUMN     "stripeInvoiceId" TEXT,
ADD COLUMN     "stripePaymentIntentId" TEXT;

-- AlterTable
ALTER TABLE "BillingPlan" ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "BillingInvoice_stripeInvoiceId_key" ON "BillingInvoice"("stripeInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPlan_stripeCustomerId_key" ON "BillingPlan"("stripeCustomerId");

-- CreateIndex
CREATE INDEX "BillingPlan_stripeCustomerId_idx" ON "BillingPlan"("stripeCustomerId");
