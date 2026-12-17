#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p backups
dump="backups/lotos-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
docker compose exec -T db pg_dump -U lotos -d lotos -Fc > "$dump.partial"
docker compose exec -T db pg_restore --list < "$dump.partial" > /dev/null
mv "$dump.partial" "$dump"
printf '%s\n' "$dump"
