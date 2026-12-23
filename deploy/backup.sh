#!/bin/sh
# Saves the database, and photos kept on this server, to deploy/backups. Keeps 14 days.
# Every night, with cron:  15 21 * * * cd /srv/sellora && sh deploy/backup.sh
# Copy the folder to another place too. A backup on the same server does not survive the server.
set -eu
cd "$(dirname "$0")/.."
dc() { docker compose --env-file deploy/.env -f deploy/compose.yml "$@"; }
umask 077
mkdir -p deploy/backups
name=deploy/backups/$(date -u +%Y%m%d-%H%M%S)
# Written under another name first, so a half-finished file never looks like a backup.
dc exec -T postgres pg_dump -U sellora -Fc sellora > "$name.dump.part"
dc exec -T postgres pg_restore --list < "$name.dump.part" > /dev/null
mv "$name.dump.part" "$name.dump"
dc exec -T api tar -cf - -C /repo/apps/api/.data . > "$name.photos.tar.part"
mv "$name.photos.tar.part" "$name.photos.tar"
find deploy/backups -type f -mtime +14 \( -name '*.dump' -o -name '*.photos.tar' -o -name '*.part' \) -delete
echo "Saved $name.dump and $name.photos.tar"
