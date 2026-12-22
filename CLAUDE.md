<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Imogene — Claude Code project instructions

## What this is

A web application that evolves images and image filters by genetic programming, successor to Harley's 1993 Windows
program. The vision is `docs/imogene-initial-overview.docx`. The project is at the design stage.

## Conventions

Harley's general way of working is in [`.claude/rules/general.md`](.claude/rules/general.md), a **generated copy**:
never edit it here. Change `general.md` in the `working-rules` repository, then run
`python3 ../working-rules/sync.py .`; `scripts/lint-working-rules.py` fails if the copy was edited in place.

Specific to Imogene:

- **This repository is public.** Nothing goes in that is someone else's copyright (papers, third-party code without a
  licence), a secret, or a personal photo.
- **`original/` is read-only history.** Never edit, reformat or build on those files in place.
