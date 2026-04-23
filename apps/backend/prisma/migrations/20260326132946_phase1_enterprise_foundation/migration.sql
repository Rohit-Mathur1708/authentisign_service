-- CreateEnum
CREATE TYPE "TemplateComponentType" AS ENUM ('HEADER', 'FOOTER', 'TEXT_BLOCK', 'IMAGE_BLOCK', 'RECIPIENT_BLOCK', 'MERGE_FIELD_GROUP', 'LEGAL_BLOCK');

-- CreateEnum
CREATE TYPE "MergeFieldScope" AS ENUM ('TENANT', 'SENDER', 'RECIPIENT', 'ENVELOPE', 'SYSTEM', 'CUSTOM');

-- AlterEnum
ALTER TYPE "RenderingMode" ADD VALUE 'COMPOSITE_LAYOUT';

-- AlterTable
ALTER TABLE "TemplateVersion" ADD COLUMN     "footerConfig" JSONB,
ADD COLUMN     "headerConfig" JSONB,
ADD COLUMN     "layoutConfig" JSONB;

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "dateFormat" TEXT,
ADD COLUMN     "defaultLocale" TEXT,
ADD COLUMN     "defaultTimezone" TEXT,
ADD COLUMN     "emailReplyTo" TEXT,
ADD COLUMN     "legalName" TEXT,
ADD COLUMN     "supportEmail" TEXT,
ADD COLUMN     "supportPhone" TEXT,
ADD COLUMN     "websiteUrl" TEXT;

-- AlterTable
ALTER TABLE "TenantBranding" ADD COLUMN     "accentColor" TEXT DEFAULT '#0F172A',
ADD COLUMN     "brandName" TEXT,
ADD COLUMN     "customCss" TEXT,
ADD COLUMN     "emailBannerUrl" TEXT,
ADD COLUMN     "emailHeader" TEXT,
ADD COLUMN     "portalSubtitle" TEXT,
ADD COLUMN     "portalTitle" TEXT;

-- CreateTable
CREATE TABLE "TemplateComponent" (
    "id" UUID NOT NULL,
    "templateVersionId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "componentType" "TemplateComponentType" NOT NULL,
    "key" TEXT,
    "pageNumber" INTEGER,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TemplateComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemplateMergeField" (
    "id" UUID NOT NULL,
    "templateVersionId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "scope" "MergeFieldScope" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sampleValue" TEXT,
    "fallbackValue" TEXT,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TemplateMergeField_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TemplateComponent_templateVersionId_idx" ON "TemplateComponent"("templateVersionId");

-- CreateIndex
CREATE INDEX "TemplateComponent_templateVersionId_componentType_idx" ON "TemplateComponent"("templateVersionId", "componentType");

-- CreateIndex
CREATE INDEX "TemplateMergeField_templateVersionId_idx" ON "TemplateMergeField"("templateVersionId");

-- CreateIndex
CREATE INDEX "TemplateMergeField_templateVersionId_scope_idx" ON "TemplateMergeField"("templateVersionId", "scope");

-- CreateIndex
CREATE UNIQUE INDEX "TemplateMergeField_templateVersionId_key_key" ON "TemplateMergeField"("templateVersionId", "key");

-- AddForeignKey
ALTER TABLE "TemplateComponent" ADD CONSTRAINT "TemplateComponent_templateVersionId_fkey" FOREIGN KEY ("templateVersionId") REFERENCES "TemplateVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemplateMergeField" ADD CONSTRAINT "TemplateMergeField_templateVersionId_fkey" FOREIGN KEY ("templateVersionId") REFERENCES "TemplateVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
