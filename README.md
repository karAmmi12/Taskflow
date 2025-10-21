# 📋 TaskFlow

**TaskFlow** est une plateforme complète de gestion de tâches et de recherche d'emploi, conçue pour aider les développeurs et chercheurs d'emploi à organiser leurs candidatures, suivre leurs opportunités professionnelles et générer des documents professionnels avec l'IA.

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-ISC-green.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)
![React](https://img.shields.io/badge/react-19.1.1-blue.svg)

## ✨ Fonctionnalités

### 🎯 Gestion de tâches
- **Tableau Kanban** : Organisez vos tâches avec un système de drag & drop
- **Statuts personnalisés** : Todo, En cours, Terminé
- **Priorités** : Low, Medium, High
- **Tags** : Catégorisez vos tâches avec des étiquettes
- **Dates d'échéance** : Suivez vos deadlines

### 💼 Suivi des candidatures
- **Tracker de candidatures** : Gérez vos candidatures pour stages et emplois
- **Statuts détaillés** : Applied, Interview, Rejected, Accepted
- **Informations complètes** : Entreprise, contact, salaire, localisation
- **Relances automatiques** : Programmez des dates de suivi
- **Notes personnalisées** : Gardez une trace de vos impressions

### 🔔 Alertes emploi
- **Recherche automatisée** : Configurez des alertes avec mots-clés
- **Multiples sources** : Intégration avec Adzuna, JobTome, France Travail
- **Filtres avancés** : Par localisation, salaire, type de contrat
- **Notifications** : Recevez les nouvelles offres correspondantes
- **Fréquence configurable** : Quotidienne ou hebdomadaire

### 📄 Génération de documents IA
- **CV automatisés** : Générez des CV professionnels en LaTeX
- **Lettres de motivation** : Créez des lettres personnalisées pour chaque offre
- **Templates multiples** : Différents styles disponibles
- **Export PDF** : Documents prêts à l'envoi
- **IA intégrée** : Utilisation de HuggingFace pour l'optimisation

### 👤 Profil utilisateur
- **Profil complet** : Informations personnelles et professionnelles
- **Expériences** : Historique professionnel détaillé
- **Formation** : Parcours académique
- **Compétences** : Liste de vos skills techniques
- **Langues** : Niveaux de maîtrise linguistique

## 🏗️ Architecture

### Stack Technique

**Frontend**
- ⚛️ React 19.1.1
- 🎨 TailwindCSS 4.1.14
- 🎭 Lucide React (icônes)
- 🔄 React Router DOM 7.9.4
- 🐻 Zustand (state management)
- 🎪 DnD Kit (drag & drop)
- ⚡ Vite 7.1.7

**Backend**
- 🟢 Node.js + Express 5.1.0
- 🗄️ PostgreSQL
- 🔷 Prisma ORM 6.17.0
- 🔐 JWT Authentication
- 🤖 HuggingFace Inference
- 📦 Bcrypt (hachage de mots de passe)

**Infrastructure**
- 🐳 Docker & Docker Compose
- 🔧 Make (orchestration)
- 📝 Scripts Shell automatisés
- 🌐 Nginx (production)

## 🚀 Installation

### Prérequis

- [Docker](https://www.docker.com/) (version 20.10+)
- [Docker Compose](https://docs.docker.com/compose/) (version 2.0+)
- [Make](https://www.gnu.org/software/make/) (optionnel mais recommandé)
- [Git](https://git-scm.com/)

### Installation rapide

```bash
# 1. Cloner le repository
git clone https://github.com/karAmmi12/Taskflow.git
cd Taskflow

# 2. Donner les permissions d'exécution aux scripts
chmod +x scripts/*.sh

# 3. Configuration initiale (créer le fichier .env)
make setup

# 4. Modifier le fichier .env avec vos valeurs
nano .env

# 5. Démarrer l'application en mode développement
make dev
```

L'application sera accessible sur :
- **Frontend** : http://localhost:5173
- **Backend API** : http://localhost:5000
- **Base de données** : localhost:5432

## ⚙️ Configuration

### Fichier .env

Copiez `.env.example` vers `.env` et configurez les variables :

```bash
# Application
NODE_ENV=development
APP_NAME=TaskFlow

# Backend
BACKEND_PORT=5000
JWT_SECRET=votre_secret_jwt_securise

# Base de données
POSTGRES_USER=votre_utilisateur
POSTGRES_PASSWORD=mot_de_passe_securise
POSTGRES_DB=taskflow
DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}?schema=public

# Frontend
FRONTEND_PORT=5173
VITE_API_URL=http://localhost:5000/api

# APIs externes (optionnel)
ADZUNA_APP_ID=your_adzuna_app_id
ADZUNA_APP_KEY=your_adzuna_app_key
JOBTOME_API_KEY=your_jobtome_api_key
FRANCE_TRAVAIL_CLIENT_ID=your_france_travail_client_id
FRANCE_TRAVAIL_CLIENT_SECRET=your_france_travail_client_secret

# IA (optionnel)
HUGGINGFACE_API_KEY=your_huggingface_api_key
```

### Génération de secrets sécurisés

```bash
# Générer un JWT secret
openssl rand -base64 64

# Générer un mot de passe
openssl rand -base64 32
```

## 🎮 Utilisation

### Commandes Make principales

```bash
# Aide - Afficher toutes les commandes disponibles
make help

# Développement
make dev              # Démarrer en mode développement
make logs-dev         # Voir les logs en temps réel
make restart-dev      # Redémarrer les services
make stop             # Arrêter les services

# Production
make prod             # Démarrer en mode production
make logs             # Voir les logs
make restart          # Redémarrer les services

# Base de données
make migrate          # Exécuter les migrations
make migrate-dev      # Migrations en développement
make shell-db         # Accéder au shell PostgreSQL

# Nettoyage
make clean            # Supprimer containers et volumes
make build            # Reconstruire les images
```

### Commandes Docker directes

```bash
# Développement
docker-compose -f docker-compose.dev.yml up -d
docker-compose -f docker-compose.dev.yml logs -f

# Production
docker-compose up -d
docker-compose logs -f

# Arrêter
docker-compose down
```

### Scripts disponibles

```bash
# Configuration et démarrage
./scripts/setup.sh        # Configuration initiale
./scripts/dev.sh          # Mode développement
./scripts/prod.sh         # Mode production
./scripts/stop.sh         # Arrêter les services
./scripts/clean.sh        # Nettoyer
./scripts/validate-env.sh # Valider la configuration
```

## 📡 API Endpoints

### Authentication
```
POST   /api/auth/register    # Créer un compte
POST   /api/auth/login       # Se connecter
GET    /api/auth/profile     # Obtenir le profil
```

### Tâches
```
GET    /api/tasks            # Liste des tâches
POST   /api/tasks            # Créer une tâche
PUT    /api/tasks/:id        # Modifier une tâche
DELETE /api/tasks/:id        # Supprimer une tâche
```

### Candidatures
```
GET    /api/applications     # Liste des candidatures
POST   /api/applications     # Créer une candidature
PUT    /api/applications/:id # Modifier une candidature
DELETE /api/applications/:id # Supprimer une candidature
```

### Alertes emploi
```
GET    /api/job-alerts       # Liste des alertes
POST   /api/job-alerts       # Créer une alerte
PUT    /api/job-alerts/:id   # Modifier une alerte
DELETE /api/job-alerts/:id   # Supprimer une alerte
```

### Offres d'emploi
```
GET    /api/job-offers       # Liste des offres
GET    /api/job-offers/:id   # Détails d'une offre
PUT    /api/job-offers/:id   # Marquer comme lu/sauvegardé
```

### Documents
```
GET    /api/documents        # Liste des documents
POST   /api/documents/cv     # Générer un CV
POST   /api/documents/cover-letter # Générer une lettre
GET    /api/documents/:id    # Télécharger un document
```

### Profil
```
GET    /api/profiles         # Obtenir le profil
PUT    /api/profiles         # Mettre à jour le profil
```

## 🗂️ Structure du projet

```
Taskflow/
├── backend/                 # API Backend Node.js
│   ├── src/
│   │   ├── controllers/     # Logique métier
│   │   ├── routes/          # Routes API
│   │   ├── middleware/      # Middlewares (auth, etc.)
│   │   ├── services/        # Services externes
│   │   ├── jobs/            # Tâches cron
│   │   └── server.js        # Point d'entrée
│   ├── prisma/
│   │   └── schema.prisma    # Modèle de données
│   ├── Dockerfile           # Image Docker production
│   └── package.json
│
├── frontend/                # Application React
│   ├── src/
│   │   ├── components/      # Composants React
│   │   ├── pages/           # Pages de l'application
│   │   ├── services/        # Appels API
│   │   ├── store/           # State management (Zustand)
│   │   └── App.jsx
│   ├── Dockerfile           # Image Docker production
│   └── package.json
│
├── scripts/                 # Scripts d'automatisation
│   ├── setup.sh
│   ├── dev.sh
│   ├── prod.sh
│   └── clean.sh
│
├── docker-compose.yml       # Configuration production
├── docker-compose.dev.yml   # Configuration développement
├── Makefile                 # Commandes Make
├── .env.example             # Template de configuration
├── DOCKER.md                # Documentation Docker
├── SECURITY.md              # Pratiques de sécurité
└── README.md                # Ce fichier
```

## 🐳 Docker

### Modes de déploiement

**Développement**
- Hot-reload activé sur frontend et backend
- Volumes montés pour le code source
- Logs détaillés
- Base de données séparée

**Production**
- Images optimisées
- Build frontend avec Nginx
- Variables d'environnement sécurisées
- Base de données persistante

Pour plus de détails, consultez [DOCKER.md](./DOCKER.md).

## 🔒 Sécurité

⚠️ **Important** : Ne jamais committer le fichier `.env` !

### Bonnes pratiques

- ✅ Utilisez des mots de passe forts et uniques
- ✅ Changez tous les secrets par défaut
- ✅ Gardez vos dépendances à jour
- ✅ Utilisez HTTPS en production
- ✅ Limitez les accès à la base de données
- ❌ Ne partagez jamais vos clés API
- ❌ Ne committez jamais de secrets

Pour plus d'informations, consultez [SECURITY.md](./SECURITY.md).

## 🧪 Tests

```bash
# Backend
cd backend
npm test

# Frontend
cd frontend
npm test
```

## 🛠️ Développement

### Ajouter une nouvelle fonctionnalité

1. **Backend** : Créer un nouveau contrôleur et route dans `backend/src/`
2. **Frontend** : Créer les composants dans `frontend/src/components/`
3. **Base de données** : Modifier `backend/prisma/schema.prisma`
4. **Migrations** : Exécuter `make migrate-dev`

### Debugging

```bash
# Logs du backend
make logs-dev | grep backend

# Accéder au shell du backend
make shell-backend-dev

# Vérifier la base de données
make shell-db-dev

# Prisma Studio (UI pour la DB)
cd backend && npx prisma studio
```

## 📊 Base de données

### Modèles Prisma

- **User** : Utilisateurs et authentification
- **Task** : Tâches et organisation
- **Application** : Suivi des candidatures
- **JobAlert** : Alertes de recherche d'emploi
- **JobOffer** : Offres d'emploi agrégées
- **UserProfile** : Profils détaillés
- **GeneratedDocument** : CV et lettres générés

### Migrations

```bash
# Créer une nouvelle migration
cd backend
npx prisma migrate dev --name nom_migration

# Appliquer les migrations
make migrate-dev

# Réinitialiser la base (⚠️ supprime les données)
make db-reset-dev
```

## 🚨 Dépannage

### Port déjà utilisé

```bash
# Vérifier les ports utilisés
netstat -tulpn | grep -E ':(5000|5173|5432)'

# Modifier les ports dans .env
```

### Base de données inaccessible

```bash
# Vérifier l'état de PostgreSQL
make ps-dev

# Réinitialiser la base
make db-reset-dev
make dev
```

### Images Docker corrompues

```bash
# Tout reconstruire
make clean
make build-dev
make dev
```

### Problèmes de permissions

```bash
# Scripts
chmod +x scripts/*.sh

# Volumes Docker (Linux)
sudo chown -R $USER:$USER .
```

## 🤝 Contribution

Les contributions sont les bienvenues ! Pour contribuer :

1. Fork le projet
2. Créez une branche (`git checkout -b feature/AmazingFeature`)
3. Committez vos changements (`git commit -m 'Add AmazingFeature'`)
4. Poussez vers la branche (`git push origin feature/AmazingFeature`)
5. Ouvrez une Pull Request

## 📝 Roadmap

- [ ] Notifications push
- [ ] Mode sombre
- [ ] Export des données
- [ ] Intégration calendrier
- [ ] Application mobile
- [ ] Analytics et statistiques
- [ ] Collaboration d'équipe

## 📜 License

Ce projet est sous licence ISC. Voir le fichier LICENSE pour plus de détails.

## 👥 Auteurs

- **karAmmi12** - [GitHub](https://github.com/karAmmi12)

## 🙏 Remerciements

- [Prisma](https://www.prisma.io/) pour l'ORM
- [React](https://react.dev/) pour le framework frontend
- [TailwindCSS](https://tailwindcss.com/) pour le styling
- [HuggingFace](https://huggingface.co/) pour l'IA
- [Adzuna](https://www.adzuna.fr/) pour les offres d'emploi

## 📞 Support

Pour toute question ou problème :
- Ouvrez une [issue](https://github.com/karAmmi12/Taskflow/issues)
- Consultez la [documentation Docker](./DOCKER.md)
- Consultez les [pratiques de sécurité](./SECURITY.md)

---

**Fait avec ❤️ pour faciliter votre recherche d'emploi**
