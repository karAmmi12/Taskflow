#!/usr/bin/env bash
# Sauvegarde la base, sans rien y modifier et sans les espaces de démonstration :
# ils s'effacent après 24 h, une sauvegarde les garderait plus longtemps.
# Usage : [KEEP_DAYS=14] scripts/backup.sh [dossier de destination]
#   KEEP_DAYS : une fois la sauvegarde réussie, efface celles qui sont plus anciennes.
#   STORAGE_DIR : dossier de documents à joindre, s'il y en a un.
set -euo pipefail
umask 077

root="$(cd "$(dirname "$0")/.." && pwd)"
DB_CONTAINER="${DB_CONTAINER:-taskflow-db-1}"
DEST_ROOT="${1:-$HOME/taskflow-backups}"

fail() { echo "ERREUR : $1" >&2; exit 1; }
in_db() { docker exec -i "$DB_CONTAINER" sh -c "set -o pipefail; $1"; }

docker inspect "$DB_CONTAINER" >/dev/null 2>&1 || fail "conteneur $DB_CONTAINER introuvable"
[ -z "${DB_NAME:-}" ] && [ -f "$root/.env" ] && DB_NAME="$(sed -n 's/^DB_NAME=//p' "$root/.env")"
[ -z "${DB_NAME:-}" ] && DB_NAME="$(in_db 'printf %s "$POSTGRES_DB"')"
case "$DB_NAME" in ''|*[!A-Za-z0-9_-]*) fail "nom de base invalide" ;; esac
case "${KEEP_DAYS:-1}" in *[!0-9]*|0) fail "KEEP_DAYS doit être un nombre de jours" ;; esac

mkdir -p "$DEST_ROOT"
final="$DEST_ROOT/taskflow-$(date +%Y%m%d-%H%M%S)"
[ ! -e "$final" ] || fail "$final existe déjà"
work="$final.incomplet"
mkdir "$work"

# pg_dump ne sait pas écarter des lignes : on retire les démonstrations d'une copie temporaire.
copy="${DB_NAME}_sauvegarde"
drop_copy() { in_db "dropdb -U \"\$POSTGRES_USER\" --if-exists --force $copy 2>/dev/null"; }
trap drop_copy EXIT

echo "Sauvegarde de la base $DB_NAME..."
drop_copy
in_db "createdb -U \"\$POSTGRES_USER\" -T template0 $copy"
in_db "pg_dump -U \"\$POSTGRES_USER\" -d $DB_NAME -Fc --no-owner --no-privileges | pg_restore -U \"\$POSTGRES_USER\" -d $copy --no-owner --no-privileges --exit-on-error"
in_db "psql -U \"\$POSTGRES_USER\" -d $copy -q -v ON_ERROR_STOP=1" <<'SQL'
DO $$ BEGIN
    IF EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'demoExpiresAt') THEN
        DELETE FROM users WHERE "demoExpiresAt" IS NOT NULL;
    END IF;
END $$;
SQL
in_db "pg_dump -U \"\$POSTGRES_USER\" -d $copy -Fc --no-owner --no-privileges" > "$work/base.dump"

# Un fichier tronqué ou illisible est détecté ici, pas le jour de la restauration.
in_db 'pg_restore --list' < "$work/base.dump" > /dev/null || fail "sauvegarde de la base illisible"

if [ -n "${STORAGE_DIR:-}" ]; then
    echo "Sauvegarde des documents..."
    tar -czf "$work/documents.tar.gz" -C "$STORAGE_DIR" .
    tar -tzf "$work/documents.tar.gz" > /dev/null || fail "archive des documents illisible"
fi

(cd "$work" && for f in *; do printf '%s  %s\n' "$(openssl dgst -sha256 -r "$f" | cut -d' ' -f1)" "$f"; done) > "$final.sums"
mv "$final.sums" "$work/SHA256SUMS"
mv "$work" "$final"

if [ -n "${KEEP_DAYS:-}" ]; then
    find "$DEST_ROOT" -mindepth 1 -maxdepth 1 -type d -name 'taskflow-[0-9]*-[0-9]*' -mtime "+$KEEP_DAYS" -print | while IFS= read -r old; do
        echo "Sauvegarde de plus de $KEEP_DAYS jours effacée : $old"
        rm -rf -- "$old"
    done
fi
echo "Sauvegarde terminée : $final"
