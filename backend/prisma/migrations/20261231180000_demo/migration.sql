-- Espaces de démonstration : un compte ordinaire, avec une date d'effacement. Les comptes existants n'en ont pas.
ALTER TABLE "users" ADD COLUMN "demoExpiresAt" TIMESTAMP(3);
CREATE INDEX "users_demoExpiresAt_idx" ON "users"("demoExpiresAt");
