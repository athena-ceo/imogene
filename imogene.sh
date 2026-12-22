#!/usr/bin/env bash
# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
#
# Everything routine about running Imogene on this computer.
set -euo pipefail
cd "$(dirname "$0")"

if [ -f .env ]; then set -a; . ./.env; set +a; fi
COMPOSE="docker compose -p imogene-dev -f docker-compose.dev.yml"
WEB="http://localhost:${WEB_PORT:-3070}"
SERVER="http://localhost:${SERVER_PORT:-8070}"

urls() {
  echo "  Imogene:   $WEB"
  echo "  API docs:  $SERVER/api/docs"
}

case "${1:-help}" in
  start)   $COMPOSE up -d --build --wait && urls ;;
  stop)    $COMPOSE down ;;
  restart) $COMPOSE down && $COMPOSE up -d --build --wait && urls ;;
  db)      $COMPOSE up -d --wait db ;;
  logs)    shift; $COMPOSE logs -f "$@" ;;
  ps)      $COMPOSE ps && urls ;;
  health)  curl -fsS "$SERVER/api/health" && echo ;;
  setup)   # what the tests need, outside Docker
    for part in genome server; do [ -d "$part/.venv" ] || python3.12 -m venv "$part/.venv"; done
    genome/.venv/bin/pip install -q -e 'genome[test]'
    server/.venv/bin/pip install -q -r server/requirements-test.txt -e genome
    (cd web && npm ci --no-audit --no-fund) ;;
  test)
    $COMPOSE up -d --wait db
    (cd genome && .venv/bin/pytest -q)
    (cd server && .venv/bin/pytest -q)
    (cd web && npm run check && npm test && npm run test:drawing && npm run test:app) ;;
  backup)
    mkdir -p backups
    to="backups/imogene-$(date +%Y-%m-%d-%H%M%S).sql.gz"
    $COMPOSE exec -T db pg_dump -U imogene imogene | gzip > "$to" && echo "$to" ;;
  *) echo "usage: ./imogene.sh {start|stop|restart|db|logs [service]|ps|health|setup|test|backup}" ;;
esac
