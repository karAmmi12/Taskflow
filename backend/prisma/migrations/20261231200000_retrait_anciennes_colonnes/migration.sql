-- Colonnes remplacées par les événements et par "applicationId" (migration cycle_candidature).
-- Refuse de les retirer si une seule ligne n'a pas été convertie.
DO $$ BEGIN
    IF EXISTS (SELECT FROM "Application" a WHERE NOT EXISTS (
        SELECT FROM "ApplicationEvent" e WHERE e."applicationId" = a."id" AND e."kind" = 'step'))
    THEN RAISE EXCEPTION 'Une candidature n''a aucune étape enregistrée : anciennes colonnes gardées'; END IF;
END $$;

ALTER TABLE "Application" DROP COLUMN "status", DROP COLUMN "applicationDate", DROP COLUMN "interviewDate", DROP COLUMN "followUpDate";
ALTER TABLE "JobOffer" DROP COLUMN "isSaved", DROP COLUMN "isApplied";
