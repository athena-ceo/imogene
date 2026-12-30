<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Imogene — Claude Code project instructions

## What this is

A web application that evolves images and image filters by genetic programming, successor to Harley's 1993 Windows
program. The vision is `docs/imogene-initial-overview.docx`. The design is agreed
(`docs/imogene-design-and-plan.md`); the engine and the private application work, and what follows is in the plan.

## Conventions

Harley's general way of working is in [`.claude/rules/general.md`](.claude/rules/general.md), a **generated copy**:
never edit it here. Change `general.md` in the `working-rules` repository, then run
`python3 ../working-rules/sync.py .`; `scripts/lint-working-rules.py` fails if the copy was edited in place.

Specific to Imogene:

- **This repository is public.** Nothing goes in that is someone else's copyright (papers, third-party code without a
  licence), a secret, or a personal photo.
- **`original/` is read-only history.** Never edit, reformat or build on those files in place.
- **Commits are free here; pushes wait for Harley's go** (Harley, 2026-12-30). Tested work may be committed without
  asking, and commits may stack up. A push is slow, so it happens only when Harley says so; "push the latest", or words
  like it, covers every commit that is waiting, with no need to name a branch or a commit. This replaces the commit and
  push rule in `general.md`, for this project only. Deploying, writing to production and deleting Harley's data still
  need a go-ahead each time.
- **The backlog and the issues are private** (Harley, 2026-12-22): they are the GitHub Issues of
  `athena-ceo/imogene-backlog`. Open none in this public repository, and do not copy theirs into it. A problem found
  and not fixed at once, an idea put off and a question for Harley each get one there; close it when it is done.
- **Every feature comes with automated tests, and all of them run at every push** (Harley, 2026-12-22). What draws no
  image runs on GitHub, in `.github/workflows/ci.yml`; **no image is ever drawn there** (Harley, 2026-12-24): its
  machines have no graphics card, so the screens are tested with plain tiles in place of images (`IMAGES=off`,
  `web/tests/tiles.ts`). What draws runs on the Mac before each push, in `scripts/gate.sh`, on the version being pushed;
  the push stops if a test fails. `./imogene.sh start` and `setup` turn that gate on. A new suite is added to one of
  the two in the same change. Never push around the gate (`--no-verify`).
- **Run it**: `./imogene.sh start` (web 3070, server 8070, database 5470); `setup` once, then `test`, for every suite.
  Commands take `dev` (the default) or `prod`; a write to production needs Harley's go-ahead each time.
- The server: `cd server && .venv/bin/pytest` (needs `./imogene.sh db`). A refusal is a code; its sentences, in English
  and French, are in `web/src/words.ts`, with every other word on the screens.
- The whole path in a browser: in `web/`, `npm run test:app`.
- The genetic engine: `cd genome && .venv/bin/pytest`.
- The drawing library: in `web/`, `npm run check`, `npm test`, `npm run test:drawing` (real Chrome). When a gene's code
  is meant to change an image, accept the new pictures with `UPDATE_PICTURES=1 npm run test:drawing -- -g known`.
- Look at the images after touching a gene or the breeding: `npm run sheet -- --out page.png [--photo file]`.
