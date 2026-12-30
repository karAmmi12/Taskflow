-- Réunit offres et candidatures dans un seul cycle daté.
-- Aucune ligne ni ancienne colonne n'est supprimée ici. Tout ou rien : une erreur annule l'ensemble.

CREATE TYPE "Step" AS ENUM ('spotted', 'preparing', 'sent', 'interview', 'proposal', 'accepted', 'rejected', 'closed');
CREATE TYPE "EventKind" AS ENUM ('step', 'follow_up', 'interview', 'reply');
CREATE TYPE "Certainty" AS ENUM ('exact', 'to_confirm', 'unknown');

-- Structure

ALTER TABLE "Application"
    ADD COLUMN "description" TEXT,
    ADD COLUMN "step" "Step",
    ALTER COLUMN "status" DROP NOT NULL,
    ALTER COLUMN "status" DROP DEFAULT,
    ALTER COLUMN "applicationDate" DROP NOT NULL,
    ALTER COLUMN "applicationDate" DROP DEFAULT;

ALTER TABLE "JobOffer" ADD COLUMN "applicationId" TEXT;
ALTER TABLE "Task" ADD COLUMN "applicationId" TEXT;

CREATE TABLE "ApplicationEvent" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "kind" "EventKind" NOT NULL,
    "step" "Step",
    "date" TIMESTAMP(3),
    "certainty" "Certainty" NOT NULL,
    "done" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applicationId" TEXT NOT NULL,

    CONSTRAINT "ApplicationEvent_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ApplicationEvent_step_check" CHECK (("kind" = 'step') = ("step" IS NOT NULL)),
    CONSTRAINT "ApplicationEvent_date_check" CHECK (("certainty" = 'unknown') = ("date" IS NULL))
);

-- Candidatures existantes. Un statut inconnu fait échouer la conversion, et donc toute la migration.

UPDATE "Application" SET "step" = (CASE "status" WHEN 'applied' THEN 'sent' ELSE "status" END)::"Step";

-- L'ancienne app remplissait la date d'envoi avec le jour de la saisie : dans ce cas, elle reste à confirmer.
INSERT INTO "ApplicationEvent" ("id", "applicationId", "kind", "step", "date", "certainty", "done")
SELECT gen_random_uuid(), "id", 'step', 'sent', "applicationDate",
    (CASE WHEN "applicationDate"::date = "createdAt"::date THEN 'to_confirm' ELSE 'exact' END)::"Certainty", true
FROM "Application" ORDER BY "createdAt";

INSERT INTO "ApplicationEvent" ("id", "applicationId", "kind", "step", "certainty", "done")
SELECT gen_random_uuid(), "id", 'step', "step", 'unknown', true
FROM "Application" WHERE "step" <> 'sent' ORDER BY "createdAt";

-- Entretiens et relances : rien ne prouve qu'ils ont eu lieu, ils restent donc « prévus ».
INSERT INTO "ApplicationEvent" ("id", "applicationId", "kind", "date", "certainty", "done")
SELECT gen_random_uuid(), "id", 'interview', "interviewDate", 'exact', false
FROM "Application" WHERE "interviewDate" IS NOT NULL ORDER BY "interviewDate";

INSERT INTO "ApplicationEvent" ("id", "applicationId", "kind", "date", "certainty", "done")
SELECT gen_random_uuid(), "id", 'follow_up', "followUpDate", 'exact', false
FROM "Application" WHERE "followUpDate" IS NOT NULL ORDER BY "followUpDate";

-- Offres sauvegardées ou postulées : d'abord les candidatures déjà saisies pour la même annonce.

UPDATE "JobOffer" o SET "applicationId" = (
    SELECT a."id" FROM "Application" a
    WHERE a."userId" = o."userId" AND trim(a."jobUrl") = trim(o."url") AND trim(o."url") <> ''
    ORDER BY a."createdAt", a."id" LIMIT 1
)
WHERE o."isSaved" OR o."isApplied";

-- Puis une nouvelle candidature par annonce restante ; les doublons entre sources partagent la même URL.

CREATE TEMPORARY TABLE "_converted" ON COMMIT DROP AS
SELECT o."id" AS "offerId", o."userId",
    first_value(o."id") OVER w AS "mainOfferId",
    bool_or(o."isApplied") OVER (PARTITION BY o."userId", COALESCE(NULLIF(trim(o."url"), ''), o."id")) AS "applied"
FROM "JobOffer" o
WHERE (o."isSaved" OR o."isApplied") AND o."applicationId" IS NULL
WINDOW w AS (PARTITION BY o."userId", COALESCE(NULLIF(trim(o."url"), ''), o."id") ORDER BY o."createdAt", o."id");

ALTER TABLE "_converted" ADD COLUMN "applicationId" TEXT;
UPDATE "_converted" c SET "applicationId" = m."newId"
FROM (SELECT "mainOfferId", gen_random_uuid()::text AS "newId" FROM "_converted" GROUP BY "mainOfferId") m
WHERE m."mainOfferId" = c."mainOfferId";

INSERT INTO "Application" ("id", "userId", "title", "company", "type", "step", "description", "jobUrl", "salary", "location", "updatedAt")
SELECT c."applicationId", o."userId", o."title", o."company",
    CASE WHEN o."contract" ~* '\mstage' OR o."title" ~* '\m(stage|stagiaire|intern|internship)\M' THEN 'stage' ELSE 'emploi' END,
    (CASE WHEN c."applied" THEN 'sent' ELSE 'spotted' END)::"Step",
    o."description", NULLIF(trim(o."url"), ''), o."salary", o."location", CURRENT_TIMESTAMP
FROM "_converted" c JOIN "JobOffer" o ON o."id" = c."offerId"
WHERE c."offerId" = c."mainOfferId";

INSERT INTO "ApplicationEvent" ("id", "applicationId", "kind", "step", "certainty", "done")
SELECT gen_random_uuid(), a."id", 'step', a."step", 'unknown', true
FROM "Application" a JOIN "_converted" c ON c."applicationId" = a."id" AND c."offerId" = c."mainOfferId";

UPDATE "JobOffer" o SET "applicationId" = c."applicationId" FROM "_converted" c WHERE c."offerId" = o."id";

-- La candidature garde sa copie du texte de l'annonce.
UPDATE "Application" a SET "description" = (
    SELECT o."description" FROM "JobOffer" o
    WHERE o."applicationId" = a."id" AND o."description" IS NOT NULL
    ORDER BY o."createdAt", o."id" LIMIT 1
)
WHERE a."description" IS NULL;

-- Contraintes et index

ALTER TABLE "Application" ALTER COLUMN "step" SET NOT NULL;

DROP INDEX "Application_status_idx";
CREATE INDEX "Application_step_idx" ON "Application"("step");
CREATE INDEX "ApplicationEvent_applicationId_seq_idx" ON "ApplicationEvent"("applicationId", "seq");
CREATE INDEX "JobOffer_applicationId_idx" ON "JobOffer"("applicationId");
CREATE INDEX "Task_applicationId_idx" ON "Task"("applicationId");

ALTER TABLE "Task" ADD CONSTRAINT "Task_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobOffer" ADD CONSTRAINT "JobOffer_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;
