#!/usr/bin/env bash
# Installe ou met à jour TaskFlow sur le serveur : construit, sauvegarde, migre, vérifie.
# En cas d'échec, revient à la version d'avant avec la base d'avant.
# Usage, dans le dossier du projet sur le serveur : scripts/update.sh [version]   (par défaut origin/main)
set -euo pipefail

fail() { echo "ERREUR : $1" >&2; exit 1; }
setting() { sed -n "s/^$1=//p" .env; }
keep() { # Remplace une ligne de .env, sans toucher aux autres ni aux droits du fichier
    local rest; rest="$(grep -v "^$1=" .env)"
    printf '%s\n%s=%s\n' "$rest" "$1" "$2" > .env
}
start() { docker compose up -d --wait --wait-timeout 180 --remove-orphans; }

# Tout est lu avant de commencer : la mise à jour remplace aussi ce fichier.
main() {
    cd "$(dirname "$0")/.."
    [ -f .env ] || fail ".env absent. Lancez d'abord : scripts/new-env.sh <domaine>"
    [ -z "$(git status --porcelain --untracked-files=no)" ] || fail "des fichiers du projet ont été modifiés ici"
    unset VERSION DB_NAME # Seul .env décide
    local previous next before saved="" base backups="${BACKUP_DIR:-$HOME/taskflow-backups}"
    previous="$(setting VERSION)"
    before="$(git rev-parse HEAD)"
    git fetch --quiet origin
    next="$(git rev-parse --short=12 --verify --quiet "${1:-origin/main}^{commit}")" || fail "version inconnue : ${1:-origin/main}"

    echo "1. Construction de $next. Le site actuel reste en ligne."
    git checkout --quiet --detach "$next"
    VERSION="$next" docker compose build || { git checkout --quiet --detach "$before"; fail "construction impossible, rien n'a changé"; }

    echo "2. Sauvegarde."
    VERSION="$next" docker compose up -d --wait --no-recreate db
    export DB_CONTAINER; DB_CONTAINER="$(VERSION="$next" docker compose ps --format '{{.Name}}' db)"
    base="$(setting DB_NAME)"
    if [ -n "$previous" ]; then
        VERSION="$previous" docker compose stop api # Rien ne doit s'écrire entre la sauvegarde et la migration
        if ! saved="$(scripts/backup.sh "$backups" | sed -n 's/^Sauvegarde terminée : //p')" || [ -z "$saved" ]; then
            git checkout --quiet --detach "$before"
            start || true
            fail "sauvegarde impossible, la version $previous est relancée"
        fi
        echo "   $saved"
    else
        echo "   Première installation : rien à sauvegarder."
    fi

    echo "3. Démarrage et migration."
    keep VERSION "$next"
    if start; then
        # Garde les images de cette version et de la précédente.
        docker images --format '{{.Repository}}:{{.Tag}}' | grep -E '^taskflow-(api|web):[0-9a-f]{12}$' \
            | grep -v -e ":$next\$" -e ":${previous:-$next}\$" | xargs -r docker rmi >/dev/null 2>&1 || true
        echo "TaskFlow $next est en ligne."
        return
    fi

    docker compose logs --tail 30 api >&2 || true
    [ -n "$previous" ] || fail "le démarrage a échoué (voir ci-dessus)"
    echo "Échec. Retour à la version $previous."
    base="taskflow_$(date +%Y%m%d%H%M%S)"
    docker compose stop api
    scripts/restore.sh "$saved" "$base"
    git checkout --quiet --detach "$before"
    keep VERSION "$previous"
    keep DB_NAME "$base"
    start || fail "le retour arrière a échoué aussi. Sauvegarde : $saved"
    fail "la version $next n'a pas démarré. La version $previous est de nouveau en ligne, avec les données d'avant (base $base)."
}
main "$@"
exit
