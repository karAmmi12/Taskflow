-- Collecte des offres : une même annonce peut appartenir à plusieurs comptes.

ALTER TABLE "Application" ADD COLUMN "fromOffer" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "JobAlert" ADD COLUMN "lastReport" JSONB;
ALTER TABLE "JobOffer" ADD COLUMN "dismissedAt" TIMESTAMP(3);

DROP INDEX "JobOffer_externalId_source_key";
CREATE UNIQUE INDEX "JobOffer_userId_source_externalId_key" ON "JobOffer"("userId", "source", "externalId");
