#!/usr/bin/env bash
# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# Is a running production stack whole? Page, addresses inside it, its script, the server behind it, a large upload.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE="http://localhost:${WEB_PORT:-3070}"
./imogene.sh health prod
page="$(curl -fsS "$SITE/imogene/")"
[ "$page" = "$(curl -fsS "$SITE/imogene/garden/kept")" ]
script="$(grep -o '/imogene/assets/[^"]*\.js' <<<"$page" | head -1)"
curl -fsS -o /dev/null "$SITE$script"
curl -fsS -o /dev/null "$SITE/imogene/sample.jpg"
curl -fsS "$SITE/imogene/api/characters" | grep -q tissue
# a photo of 20 MB gets as far as the server, which says that this one is no photo
head -c 20000000 /dev/zero > /tmp/not-a-photo.jpg
curl -s -F file=@/tmp/not-a-photo.jpg "$SITE/imogene/api/photos" | grep -q photo_unreadable
echo "production answers"
