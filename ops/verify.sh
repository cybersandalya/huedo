#!/usr/bin/env bash
set -euo pipefail
export LOTOS_TAG="${GITHUB_SHA:?}"
export COMPOSE_PROJECT_NAME="lotos-ci-${GITHUB_RUN_ID:?}"
export DOMAIN=localhost HTTP_BIND=127.0.0.1:18080 HTTPS_BIND=127.0.0.1:18443
export DJANGO_SECRET_KEY="$(openssl rand -hex 48)"
export PG_ADMIN_PASSWORD="$(openssl rand -hex 32)"
export POSTGRES_PASSWORD="$(openssl rand -hex 32)"
export CERT_DIR="$(mktemp -d)"
trap 'docker compose down --volumes' EXIT
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=localhost' \
  -addext 'subjectAltName=DNS:localhost' -keyout "$CERT_DIR/privkey.pem" -out "$CERT_DIR/fullchain.pem"
docker compose build
docker compose up -d --wait db
docker compose run --rm web python manage.py makemigrations --check --dry-run
docker compose run --rm web python manage.py migrate --noinput
docker compose run --rm web python manage.py check --deploy
docker compose exec -T db createdb -U postgres -O lotos test_lotos
docker compose run --rm web python -c '
import django
django.setup()
from django.conf import settings
from django.core.management import call_command
settings.SECURE_SSL_REDIRECT = False
settings.SESSION_COOKIE_SECURE = False
call_command("test", keepdb=True, interactive=False)
'
docker compose up -d --no-build --pull never web proxy
docker compose exec -T proxy nginx -t
opts=(--cacert "$CERT_DIR/fullchain.pem" --resolve localhost:18443:127.0.0.1)
curl "${opts[@]}" --retry 10 --retry-connrefused --retry-delay 2 -fsS https://localhost:18443/login/ | grep -q csrfmiddlewaretoken
curl "${opts[@]}" -fsS https://localhost:18443/static/app.js -o /dev/null
test "$(curl "${opts[@]}" -sS -o /dev/null -w '%{http_code}' https://localhost:18443/api/)" = 401
