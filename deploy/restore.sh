#!/bin/sh
# Puts a backup back. Everything newer than the backup is lost.
#   sh deploy/restore.sh deploy/backups/20270101-211500
set -eu
cd "$(dirname "$0")/.."
dc() { docker compose --env-file deploy/.env -f deploy/compose.yml "$@"; }
from=${1:?Which backup? Give its path without .dump}
[ -f "$from.dump" ] || { echo "$from.dump is not there"; exit 1; }
if [ "${YES:-}" != 1 ]; then
  printf 'This replaces the whole database. Type "restore" to go on: '
  read -r answer
  [ "$answer" = restore ] || exit 1
fi
dc stop api worker
dc up -d --wait postgres
dc exec -T postgres dropdb -U sellora --force sellora
dc exec -T postgres createdb -U sellora sellora
# The role the shops' row-level security uses belongs to the server, not to the backup.
dc exec -T postgres psql -qU sellora -d sellora -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sellora_shop') THEN CREATE ROLE sellora_shop NOLOGIN; END IF; END \$\$; GRANT sellora_shop TO sellora"
dc exec -T postgres pg_restore -U sellora -d sellora --exit-on-error < "$from.dump"
dc up -d --wait api worker
[ ! -f "$from.photos.tar" ] || dc exec -T api tar -xf - -C /repo/apps/api/.data < "$from.photos.tar"
echo "Restored $from"
