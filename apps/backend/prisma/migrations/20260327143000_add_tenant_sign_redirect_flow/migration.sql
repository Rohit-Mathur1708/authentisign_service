ALTER TABLE "Tenant"
ADD COLUMN "publicAppBaseUrl" TEXT,
ADD COLUMN "signingRedirectBaseUrl" TEXT,
ADD COLUMN "allowedSigningRedirectOrigin" TEXT,
ADD COLUMN "defaultSigningPathTemplate" TEXT;

ALTER TABLE "Envelope"
ADD COLUMN "signingRedirectPath" TEXT;

ALTER TABLE "EnvelopeRecipient"
ADD COLUMN "redirectToken" TEXT,
ADD COLUMN "redirectTokenExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "EnvelopeRecipient_redirectToken_key" ON "EnvelopeRecipient"("redirectToken");