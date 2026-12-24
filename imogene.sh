#!/usr/bin/env bash
# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
#
# Everything routine about running Imogene: ./imogene.sh <command> [dev|prod]
# dev is this computer, with the code read as it changes; prod is what the server at apps.athenadecisions.com runs.
set -euo pipefail
cd "$(dirname "$0")"

if [ -f .env ]; then set -a; . ./.env; set +a; fi
CMD="${1:-help}"
shift || true
ENVIRON=dev
case "${1:-}" in dev|prod) ENVIRON="$1"; shift ;; esac

WEB="http://localhost:${WEB_PORT:-3070}"
if [ "$ENVIRON" = prod ]; then
  COMPOSE="docker compose -p imogene -f docker-compose.server.yml"
  WEB="$WEB/imogene"
  API="$WEB/api"
  SITE="https://apps.athenadecisions.com/imogene"
else
  COMPOSE="docker compose -p imogene-dev -f docker-compose.dev.yml"
  API="http://localhost:${SERVER_PORT:-8070}/api"
  SITE="$WEB"
fi
mkdir -p backups  # ours before Docker would make it its own
BUILT="imogene-server imogene-web"  # what a deploy replaces, and a rollback brings back

urls() {
  echo "  Imogene:   $WEB/"
  if [ "$ENVIRON" = prod ]; then echo "  Public:    $SITE/"; else echo "  API docs:  $API/docs"; fi
}

health() { curl -fsS -o /dev/null "$WEB/" && curl -fsS "$API/health" && echo; }

gate() { git config core.hooksPath .githooks; }  # git copies no hooks with a clone: this turns ours on

only() { [ "$ENVIRON" = "$1" ] || { echo "$CMD is for $1: ./imogene.sh $CMD${2:-}"; exit 1; }; }

backup() { $COMPOSE run --rm -T --no-deps backup once; }  # the same as each day's: scripts/backup.sh

case "$CMD" in
  start)   if [ "$ENVIRON" = dev ]; then gate; fi; $COMPOSE up -d --build --wait && urls ;;
  stop)    $COMPOSE down ;;
  restart) $COMPOSE down && $COMPOSE up -d --build --wait && urls ;;
  logs)    $COMPOSE logs -f "$@" ;;
  ps)      $COMPOSE ps && urls ;;
  health)  health ;;
  backup)  backup ;;
  invite)
    [ -n "${1:-}" ] || { echo 'Who is it for? ./imogene.sh invite [dev|prod] "Ana"'; exit 1; }
    code="$($COMPOSE exec -T server python -m app.command invite "$1")"
    echo "$SITE/?invite=$code" ;;
  admin)
    [ -n "${1:-}" ] || { echo 'Which account? ./imogene.sh admin [dev|prod] ana@example.com'; exit 1; }
    $COMPOSE exec -T server python -m app.command admin "$1" && echo "$1 now looks after the people" ;;

  password)
    [ -n "${1:-}" ] || { echo 'Which account? ./imogene.sh password [dev|prod] ana@example.com'; exit 1; }
    code="$($COMPOSE exec -T server python -m app.command password "$1")"
    echo "$SITE/?password=$code" ;;

  db)      only dev; $COMPOSE up -d --wait db ;;
  setup)   # what the tests need, outside Docker
    only dev
    gate
    for part in genome server; do [ -d "$part/.venv" ] || python3.12 -m venv "$part/.venv"; done
    genome/.venv/bin/pip install -q -e 'genome[test]'
    server/.venv/bin/pip install -q -r server/requirements-test.txt -e genome
    (cd web && npm ci --no-audit --no-fund) ;;
  test)
    only dev
    $COMPOSE up -d --wait db
    (cd genome && .venv/bin/pytest -q)
    (cd server && .venv/bin/pytest -q)
    (cd web && npm run check && npm test && npm run test:drawing && npm run test:app) ;;

  gate)    only dev; gate; scripts/gate.sh HEAD ;;

  deploy)  # on the server, from its checkout
    only prod " prod"
    git pull --ff-only
    if [ -n "$($COMPOSE ps -q db)" ]; then backup; fi
    for image in $BUILT; do
      if docker image inspect "$image" >/dev/null 2>&1; then docker tag "$image" "$image:rollback"; fi
    done
    $COMPOSE up -d --build --wait --remove-orphans && health && urls ;;
  nginx)  # on the server: our part of the site's nginx file, checked before it is used, and taken back if it is wrong
    only prod " prod"
    site="$(readlink -f "${NGINX_SITE:-/etc/nginx/sites-enabled/apps.athenadecisions.com}")"
    [ -f "$site" ] || { echo "No nginx file at $site: set NGINX_SITE to the site's file."; exit 1; }
    old="backups/nginx-$(date +%Y-%m-%d-%H%M%S).conf"
    sudo cat "$site" > "$old"
    python3 scripts/nginx_install.py "$old" > "$old.new"
    diff "$old" "$old.new" && { rm "$old" "$old.new"; echo "Already there."; exit 0; }
    sudo tee "$site" < "$old.new" >/dev/null
    rm "$old.new"
    if sudo nginx -t; then
      sudo systemctl reload nginx && echo "$SITE/ is served. The file as it was: $old"
    else
      sudo tee "$site" < "$old" >/dev/null
      echo "nginx refused it: $site is back as it was."; exit 1
    fi ;;
  rollback)  # to the build the last deploy replaced; what people made since stays
    only prod " prod"
    for image in $BUILT; do
      docker image inspect "$image:rollback" >/dev/null 2>&1 || { echo "No earlier build is kept."; exit 1; }
    done
    for image in $BUILT; do docker tag "$image:rollback" "$image"; done
    $COMPOSE up -d --no-build --wait && health && urls ;;

  *) cat <<'EOF'
./imogene.sh <command> [dev|prod]     dev when nothing is said

  start | stop | restart | ps | health
  logs [dev|prod] [service]
  backup [dev|prod]    the database and the photos, into backups/; prod makes one each day by itself

  invite [dev|prod] "Ana"   a link that lets one person in
  admin [dev|prod] ana@example.com   lets this account invite, suspend and remove people
  password [dev|prod] ana@example.com   a link to choose a new password, for a day

  db                   only the database, for the tests
  setup                what the tests need, once
  test                 every suite
  gate                 the tests that draw, on the last commit; every push runs them first

  deploy prod          on the server: pull, back up, rebuild, restart, check
  nginx prod           on the server: add /imogene/ to the site, once
  rollback prod        on the server: back to the build the last deploy replaced
EOF
  ;;
esac
