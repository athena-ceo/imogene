#!/bin/sh
# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# In a container beside the database: backup.sh once makes a backup now; backup.sh daily makes one a day, for ever.
# A backup is imogene-<prod or dev>-<when>.sql.gz, whole or not there, and a folder of the photos beside it. A photo
# already in the backup before is linked and not copied, so that thirty days of photos take the room of one.
set -eu
set -o pipefail
umask 077
cd /backups
all="imogene-$ENVIRON-"

once() (
  exec 9>.lock
  flock 9 # a deploy and the day's own backup may come together
  rm -rf "$all"*.part
  to="$all$(date +%Y-%m-%d-%H%M%S)"
  pg_dump -h db -U imogene imogene | gzip > "$to.sql.gz.part"
  gzip -dc "$to.sql.gz.part" | tail -n 5 | grep -q "PostgreSQL database dump complete"
  before="$(ls -d "$all"*.photos 2>/dev/null | tail -n 1)" || before=""
  mkdir "$to.photos.part"
  for photo in /photos/*; do
    name="${photo##*/}"
    [ -f "$photo" ] || continue
    if [ -n "$before" ] && [ -f "$before/$name" ]; then
      ln "$before/$name" "$to.photos.part/$name"
    else # one that its owner removes just now is not missing
      cp "$photo" "$to.photos.part/$name" || [ ! -f "$photo" ]
    fi
  done
  owner="$(stat -c %u:%g .)" # whoever runs the server can take it away
  chown -R "$owner" "$to.photos.part" "$to.sql.gz.part"
  mv "$to.photos.part" "$to.photos"
  mv "$to.sql.gz.part" "$to.sql.gz" # last: it is what says that a backup is whole
  echo "backups/$to.sql.gz and .photos"
  # Only now, with a new one that is whole, do the old ones go. What someone deleted goes with them, as "Your data" says.
  if [ -n "${KEEP_DAYS:-}" ]; then
    find . -maxdepth 1 -name "$all*" -mtime "+$((KEEP_DAYS - 1))" -print -exec rm -rf {} + | sed 's/^/Erased: /'
  fi
)

case "$1" in
  once) once ;;
  daily)
    while :; do
      if [ -z "$(find . -maxdepth 1 -name "$all*.sql.gz" -mmin -1435)" ]; then
        # in a shell of its own, or a failure would not stop it halfway
        sh "$0" once || echo "No backup was made. Nothing was erased, and the next try is in an hour." >&2
      fi
      sleep 3600
    done ;;
  recent) [ -n "$(find . -maxdepth 1 -name "$all*.sql.gz" -mmin -2880)" ] ;;
esac
