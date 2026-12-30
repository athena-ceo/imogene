#!/usr/bin/env bash
# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# Is a running production stack whole? Page, addresses inside it, its script, the server behind it, a large upload.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE="http://localhost:${WEB_PORT:-3070}"
./imogene.sh health prod
page="$(curl -fsS "$SITE/")"
[ "$page" = "$(curl -fsS "$SITE/garden/kept")" ]
script="$(grep -o '/assets/[^"]*\.js' <<<"$page" | head -1)"
curl -fsS -o /dev/null "$SITE$script"
curl -fsS -o /dev/null "$SITE/sample.jpg"
# links to where Imogene lived first lead to the same page at its address, whatever they carry
leads() { [ "$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$SITE$1")" = "302 https://$(cat web/address)$2" ] || { echo "$1 does not lead to $2"; exit 1; }; }
leads /imogene /
leads "/imogene/?invite=a-B_9" "/?invite=a-B_9"
leads "/imogene/?password=a-B_9" "/?password=a-B_9"
leads "/imogene/evolution/1?image=a%2Fb&large=" "/evolution/1?image=a%2Fb&large="
# nobody comes in without an invitation, and an invitation lets one in
api="$SITE/api"
curl -s "$api/characters" | grep -q invitation_needed
curl -fsS "$api/account" | grep -q '"contact":"contact@athenadecisions.com"'
code="$(./imogene.sh invite prod "the check of production" | sed 's/.*invite=//')"
in="$(curl -fsS -D - -o /dev/null -H 'Content-Type: application/json' -d "{\"code\": \"$code\"}" "$api/account/invitation" | sed -n 's/^[Ss]et-[Cc]ookie: \([^;]*\).*/\1/p')"
curl -fsS -H "Cookie: $in" "$api/characters" | grep -q tissue
# a photo of 20 MB gets as far as the server, which says that this one is no photo
head -c 20000000 /dev/zero > /tmp/not-a-photo.jpg
curl -s -H "Cookie: $in" -F file=@/tmp/not-a-photo.jpg "$api/photos" | grep -q photo_unreadable
# the day's backup is made by itself, and holds the people and the photos; an old one goes only when a new one is whole
box() { docker compose -p imogene -f docker-compose.server.yml run --rm -T --no-deps "$@"; }
box --entrypoint sh backup -c '
  set -e; cd /backups
  ls imogene-prod-*.sql.gz >/dev/null
  mkdir imogene-prod-2020-01-01-000000.photos
  touch imogene-prod-2020-01-01-000000.sql.gz imogene-dev-2020-01-01-000000.sql.gz
  touch -d "2020-01-01 00:00" imogene-*-2020-01-01-000000.*'
old() { box --entrypoint sh backup -c 'ls -d /backups/imogene-*-2020-* | wc -l'; }
python3 -c 'import struct,zlib,sys
c=lambda k,d: struct.pack(">I",len(d))+k+d+struct.pack(">I",zlib.crc32(k+d))
sys.stdout.buffer.write(b"\x89PNG\r\n\x1a\n"+c(b"IHDR",struct.pack(">IIBBBBB",8,8,8,2,0,0,0))+c(b"IDAT",zlib.compress(b"\0"*200))+c(b"IEND",b""))' > /tmp/a-photo.png
photo="$(curl -fsS -H "Cookie: $in" -F file=@/tmp/a-photo.png "$api/photos" | sed 's/.*"id":"\([^"]*\)".*/\1/')"
if box -e PGPASSWORD=wrong backup once 2>/dev/null; then echo "A backup without the database was called whole"; exit 1; fi
[ "$(old)" -eq 3 ]
./imogene.sh backup prod
[ "$(old)" -eq 1 ]  # that of dev is not its business
sleep 1
./imogene.sh backup prod
box --entrypoint sh -e PHOTO="$photo" backup -c '
  set -e; cd /backups
  last="$(ls imogene-prod-*.sql.gz | tail -n 1)"
  psql -q -h db -U imogene -c "drop database if exists again" -c "create database again" imogene 2>/dev/null
  gzip -dc "$last" | psql -q -v ON_ERROR_STOP=1 -h db -U imogene again >/dev/null  # it can be put back
  psql -At -h db -U imogene -c "select note from invitation" again | grep -q "the check of production"
  psql -q -h db -U imogene -c "drop database again" imogene
  [ "$(stat -c %h "${last%.sql.gz}.photos/$PHOTO.jpg")" -eq 2 ]  # stored once for both
  [ -z "$(find . -name "*.part")" ]
  rm imogene-dev-2020-01-01-000000.sql.gz'
echo "production answers"
