#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /opt/lotos
tag=${1:?}
[[ "$tag" =~ ^[0-9a-f]{40}$ ]]
release="$PWD/releases/$tag"
test -f .env
exec 9>.deploy.lock
flock -w 60 9
export LOTOS_TAG="$tag"
dc() { docker compose -p lotos --project-directory /opt/lotos --env-file /opt/lotos/.env -f "$release/compose.yaml" "$@"; }
dc config --quiet
if [[ -f "$release/images.tar.gz" ]]; then
  (cd "$release" && sha256sum -c images.sha256)
  docker load -i "$release/images.tar.gz"
fi
docker image inspect "lotos-web:$tag" "lotos-proxy:$tag" >/dev/null
if [[ ! -e init.sql ]]; then install -m 644 "$release/init.sql" init.sql; fi
dc up -d --wait db
dc run --rm --no-deps --pull never web python manage.py check --deploy
domain=$(dc run --rm --no-deps --pull never -T web printenv DOMAIN)
[[ "$domain" =~ ^[a-z0-9.-]+$ ]]
mkdir -p backups
dump="backups/before-$tag-$(date -u +%Y%m%dT%H%M%SZ).dump"
dc exec -T db pg_dump -U lotos -d lotos -Fc > "$dump.partial"
dc exec -T db pg_restore --list < "$dump.partial" >/dev/null
mv "$dump.partial" "$dump"
dc run --rm --no-deps --pull never web python manage.py migrate --noinput
dc up -d --no-deps --no-build --pull never --force-recreate web proxy
dc exec -T proxy nginx -t
curl --resolve "$domain:443:127.0.0.1" --retry 10 --retry-connrefused --retry-delay 2 -fsS "https://$domain/login/" | grep -q csrfmiddlewaretoken
test "$(curl --resolve "$domain:443:127.0.0.1" -sS -o /dev/null -w '%{http_code}' "https://$domain/api/")" = 401
ln -sfn "$release" current
printf '%s\n' "$tag" > .deployed
rm -f "$release/images.tar.gz"
