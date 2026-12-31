# TaskFlow

Une application pour suivre sa recherche d'emploi : les offres, les candidatures, les relances et les documents, au même endroit.

- **Aujourd'hui** dit quoi faire, et depuis combien de temps chaque entreprise se tait.
- **Offres** : des alertes interrogent Adzuna et France Travail. Une offre gardée devient une candidature.
- **Candidatures** : chaque étape, relance et entretien est un événement daté. Une date inconnue reste inconnue.
- **Dossier** : un profil, des CV et des lettres modifiables, exportés en PDF au texte sélectionnable.
- **Démo** : un espace fictif et isolé pour chaque visiteur, effacé après 24 h.

L'application fonctionne sans IA et sans compte chez un tiers.

## Technique

| | |
|---|---|
| Interface | React 19, TypeScript, Vite, Tailwind, TanStack Query |
| API | Node 24, Express 5, Prisma, PostgreSQL 15 |
| PDF | Chromium, une page à la fois, dans son bac à sable et sans réseau |
| Tests | Vitest, Playwright, axe |
| Production | Docker Compose et Caddy (HTTPS automatique) |

Les mots du projet sont dans [GLOSSARY.md](GLOSSARY.md), les protections dans [SECURITY.md](SECURITY.md), l'installation d'un serveur dans [DOCKER.md](DOCKER.md).

## Lancer sur sa machine

Il faut Docker et Node 24 (`nvm use`).

```bash
npm run setup      # une fois : dépendances et navigateur de test
npm run dev        # http://127.0.0.1:5173
npm run example    # dans un autre terminal : un compte rempli d'exemples
```

La base tourne dans Docker sur le port 55432, séparée de tout autre PostgreSQL. Les offres sont fictives, sans réseau. Pour interroger les vrais sites, mettre les clés dans `backend/.env` (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `FRANCE_TRAVAIL_CLIENT_ID`, `FRANCE_TRAVAIL_CLIENT_SECRET`), puis :

```bash
OFFER_SOURCE=real npm run dev
```

## Tests

```bash
npm test             # API, migrations, sauvegardes, règles de l'interface
npm run test:e2e     # parcours dans un navigateur, ordinateur et mobile
npm run test:prod    # la configuration de production, montée à part puis effacée
```
