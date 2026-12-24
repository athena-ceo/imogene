#!/usr/bin/env bash
# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# Tests that draw, on this computer's graphics card, of a version exactly as committed: scripts/gate.sh <commit> [what GitHub has]
# GitHub has no graphics card and draws nothing, so this is the only place where images are tested.
set -euo pipefail
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
cd "$(dirname "$0")/.."
here="$PWD"
new="$(git rev-parse "$1^{commit}")"
old="${2:-}"

if [ -n "$old" ] && git cat-file -e "$old^{commit}" 2>/dev/null && git diff --quiet "$old" "$new" -- genome server web scripts/gate.sh; then
  echo "Nothing that draws has changed since the last push."
  exit 0
fi
[ -d genome/.venv ] && [ -d server/.venv ] && [ -d web/node_modules ] || { echo "The tests need ./imogene.sh setup first."; exit 1; }

echo "Testing the images of $(git log -1 --format='%h, %s' "$new")"
./imogene.sh db >/dev/null 2>&1 || { echo "The database does not start: is Docker running?"; exit 1; }
work="$(mktemp -d "${TMPDIR:-/tmp}/imogene-gate.XXXXXX")"
git archive "$new" genome server web | tar -xf - -C "$work"
ln -s "$here/genome/.venv" "$work/genome/.venv"
ln -s "$here/server/.venv" "$work/server/.venv"
if cmp -s web/package-lock.json "$work/web/package-lock.json"; then
  cp -Rc web/node_modules "$work/web/node_modules" 2>/dev/null || cp -R web/node_modules "$work/web/node_modules"
else
  (cd "$work/web" && npm ci --no-audit --no-fund --silent)
fi
export PYTHONPATH="$work/genome" # the genes of this version, not those being worked on
unset IMAGES
if (cd "$work/web" && npx playwright test --reporter=line && npx playwright test -c playwright.app.config.ts --reporter=line); then
  rm -rf "${work:?}"
  echo "The images are as they should be."
else
  echo "Not pushed: a test that draws has failed. What it saw is in $work/web/test-results"
  exit 1
fi
