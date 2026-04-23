-- AlterEnum
ALTER TYPE "FieldType" ADD VALUE 'VARIABLE';

-- AlterTable (TemplateField)
ALTER TABLE "TemplateField" ADD COLUMN "variableKey" TEXT;

-- AlterTable (Envelope — store prefill variables)
ALTER TABLE "Envelope" ADD COLUMN "variables" JSONB;

-- CreateIndex (unique constraint where variableKey is not null)
CREATE UNIQUE INDEX "TemplateField_templateVersionId_variableKey_key" ON "TemplateField"("templateVersionId", "variableKey");
