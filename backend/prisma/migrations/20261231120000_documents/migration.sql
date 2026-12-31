-- Profil : un identifiant stable par expérience, formation, langue et compétence.
UPDATE "UserProfile" SET
    "experiences" = ARRAY(
        SELECT CASE WHEN jsonb_typeof(item) = 'object' THEN item || jsonb_build_object('id', gen_random_uuid()) ELSE item END
        FROM unnest("experiences") WITH ORDINALITY AS list(item, position) ORDER BY position),
    "education" = ARRAY(
        SELECT CASE WHEN jsonb_typeof(item) = 'object' THEN item || jsonb_build_object('id', gen_random_uuid()) ELSE item END
        FROM unnest("education") WITH ORDINALITY AS list(item, position) ORDER BY position),
    "languages" = ARRAY(
        SELECT CASE WHEN jsonb_typeof(item) = 'object' THEN item || jsonb_build_object('id', gen_random_uuid()) ELSE item END
        FROM unnest("languages") WITH ORDINALITY AS list(item, position) ORDER BY position);

ALTER TABLE "UserProfile" RENAME COLUMN "skills" TO "oldSkills";
ALTER TABLE "UserProfile" ADD COLUMN "skills" JSONB[] DEFAULT ARRAY[]::JSONB[];
UPDATE "UserProfile" SET "skills" = ARRAY(
    SELECT jsonb_build_object('id', gen_random_uuid(), 'name', item)
    FROM unnest("oldSkills") WITH ORDINALITY AS list(item, position) ORDER BY position);
ALTER TABLE "UserProfile" DROP COLUMN "oldSkills";

-- Documents : le contenu est enregistré, le PDF est refait à la demande.
-- Les anciens n'ont pas de contenu : leur fichier reste téléchargeable.
ALTER TABLE "GeneratedDocument" ADD COLUMN "title" TEXT;
UPDATE "GeneratedDocument" SET "title" = regexp_replace("filename", '\.pdf$', '');
ALTER TABLE "GeneratedDocument" ALTER COLUMN "title" SET NOT NULL;
ALTER TABLE "GeneratedDocument" ADD COLUMN "content" JSONB;
ALTER TABLE "GeneratedDocument" ADD COLUMN "applicationId" TEXT;
ALTER TABLE "GeneratedDocument" ALTER COLUMN "filename" DROP NOT NULL;
ALTER TABLE "GeneratedDocument" ALTER COLUMN "filePath" DROP NOT NULL;

CREATE INDEX "GeneratedDocument_applicationId_idx" ON "GeneratedDocument"("applicationId");
ALTER TABLE "GeneratedDocument" ADD CONSTRAINT "GeneratedDocument_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE SET NULL ON UPDATE CASCADE;
