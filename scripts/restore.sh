#!/usr/bin/env bash
# Restaure une sauvegarde dans une base NOUVELLE et un dossier NOUVEAU.
# N'écrase jamais rien : s'arrête si la base ou le dossier existe déjà.
# Usage : scripts/restore.sh <dossier de sauvegarde> <nouvelle base> [nouveau dossier de documents]
set -euo pipefail
umask 077

fail() { echo "ERREUR : $1" >&2; exit 1; }
[ $# -eq 2 ] || [ $# -eq 3 ] || fail "usage : $0 <sauvegarde> <nouvelle base> [nouveau dossier de documents]"
SRC="$1"; DB_NAME="$2"; DOCS="${3:-}"
DB_CONTAINER="${DB_CONTAINER:-taskflow-db-1}"
in_db() { docker exec -i "$DB_CONTAINER" sh -c "$1"; }

case "$DB_NAME" in ''|*[!A-Za-z0-9_-]*) fail "nom de base invalide" ;; esac
[ -f "$SRC/base.dump" ] && [ -f "$SRC/SHA256SUMS" ] || fail "sauvegarde incomplète : $SRC"
[ ! -f "$SRC/documents.tar.gz" ] || [ -n "$DOCS" ] || fail "cette sauvegarde contient des documents : indiquez un nouveau dossier"
[ -z "$DOCS" ] || [ ! -e "$DOCS" ] || fail "$DOCS existe déjà"

while read -r sum file; do
    [ "$(openssl dgst -sha256 -r "$SRC/$file" | cut -d' ' -f1)" = "$sum" ] || fail "$file est altéré"
done < "$SRC/SHA256SUMS"

in_db "createdb -U \"\$POSTGRES_USER\" $DB_NAME" || fail "la base $DB_NAME existe déjà ou ne peut pas être créée"
in_db "pg_restore -U \"\$POSTGRES_USER\" -d $DB_NAME --no-owner --no-privileges --exit-on-error --single-transaction" < "$SRC/base.dump"

if [ -f "$SRC/documents.tar.gz" ]; then
    mkdir -p "$DOCS"
    tar -xzf "$SRC/documents.tar.gz" -C "$DOCS"
fi
echo "Restauration terminée : base $DB_NAME${DOCS:+, documents dans $DOCS}"
