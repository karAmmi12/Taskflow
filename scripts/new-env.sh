#!/usr/bin/env bash
# Crée le fichier .env de production, avec des secrets tirés au hasard. Ne remplace jamais un fichier existant.
# Usage : scripts/new-env.sh <domaine>
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

fail() { echo "ERREUR : $1" >&2; exit 1; }
[ $# -eq 1 ] || fail "usage : $0 <domaine>"
case "$1" in ''|*[!A-Za-z0-9.-]*) fail "domaine invalide, sans https:// ni /" ;; esac
[ ! -e .env ] || fail ".env existe déjà"

cat > .env <<EOF
# Production. Ne pas copier ailleurs, ne pas mettre dans Git.
SITE_ADDRESS=$1
POSTGRES_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$(openssl rand -hex 48)

# Ouvrir la démo seulement après les vérifications de DOCKER.md
DEMO_OPEN=false
REGISTRATION_OPEN=false

# Sites d'offres, facultatifs
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
FRANCE_TRAVAIL_CLIENT_ID=
FRANCE_TRAVAIL_CLIENT_SECRET=

# Tenus à jour par scripts/update.sh
VERSION=
DB_NAME=taskflow
EOF
echo ".env créé pour $1. Les secrets y sont déjà ; ils ne s'affichent pas."
