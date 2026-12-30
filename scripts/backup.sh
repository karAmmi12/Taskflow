#!/usr/bin/env bash
# Sauvegarde la base et les documents, sans rien modifier.
# Usage : scripts/backup.sh [dossier de destination]
# Script autonome : il peut être copié seul sur le serveur.
set -euo pipefail
umask 077

DB_CONTAINER="${DB_CONTAINER:-taskflow-postgres}"
STORAGE_DIR="${STORAGE_DIR:-$(cd "$(dirname "$0")/.." && pwd)/backend/storage}"
DEST_ROOT="${1:-$HOME/taskflow-backups}"

fail() { echo "ERREUR : $1" >&2; exit 1; }
in_db() { docker exec -i "$DB_CONTAINER" sh -c "$1"; }

docker inspect "$DB_CONTAINER" >/dev/null 2>&1 || fail "conteneur $DB_CONTAINER introuvable"
[ -z "${DB_NAME:-}" ] && DB_NAME="$(in_db 'printf %s "$POSTGRES_DB"')"
case "$DB_NAME" in ''|*[!A-Za-z0-9_-]*) fail "nom de base invalide" ;; esac

mkdir -p "$DEST_ROOT"
final="$DEST_ROOT/taskflow-$(date +%Y%m%d-%H%M%S)"
[ ! -e "$final" ] || fail "$final existe déjà"
work="$final.incomplet"
mkdir "$work"

echo "Sauvegarde de la base $DB_NAME..."
in_db "pg_dump -U \"\$POSTGRES_USER\" -d $DB_NAME -Fc --no-owner --no-privileges" > "$work/base.dump"

# Un fichier tronqué ou illisible est détecté ici, pas le jour de la restauration.
in_db 'pg_restore --list' < "$work/base.dump" > /dev/null || fail "sauvegarde de la base illisible"

if [ -d "$STORAGE_DIR" ]; then
    echo "Sauvegarde des documents..."
    tar -czf "$work/documents.tar.gz" -C "$STORAGE_DIR" .
    tar -tzf "$work/documents.tar.gz" > /dev/null || fail "archive des documents illisible"
else
    echo "ATTENTION : aucun dossier de documents dans $STORAGE_DIR, base seule sauvegardée." >&2
fi

(cd "$work" && for f in *; do printf '%s  %s\n' "$(openssl dgst -sha256 -r "$f" | cut -d' ' -f1)" "$f"; done) > "$final.sums"
mv "$final.sums" "$work/SHA256SUMS"
mv "$work" "$final"
echo "Sauvegarde terminée : $final"
