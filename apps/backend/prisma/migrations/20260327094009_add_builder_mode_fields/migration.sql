-- DropForeignKey
ALTER TABLE "TemplateVersion" DROP CONSTRAINT "TemplateVersion_documentAssetId_fkey";

-- AlterTable
ALTER TABLE "TemplateVersion" ADD COLUMN     "builderHtml" TEXT,
ADD COLUMN     "sourceFormat" TEXT,
ALTER COLUMN "documentAssetId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "TemplateVersion" ADD CONSTRAINT "TemplateVersion_documentAssetId_fkey" FOREIGN KEY ("documentAssetId") REFERENCES "DocumentAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
