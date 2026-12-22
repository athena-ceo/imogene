<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Changelog

## [Unreleased]

### 2026-12-22

- **Repository created** with Harley's overview, his source files from the 1994, 1998, 1999 and 2010 versions, a link
  to Karl Sims' 1991 paper, and the shared working rules.
- **Design agreed**: `docs/imogene-design-and-plan.md`, with a survey of genetic art in `docs/genetic-art-survey.md`.
- **Genetic engine** (`genome/`, MIT): a typed language for images in three parts, form, light and colour; expressions
  from chance, mutation and mating, with a record of what changed at each birth.
- **Drawing library** (`web/src/drawing/`): 49 genes drawn on the graphics card, photos and growing tissue included. One
  ready-made shader runs any expression, as byte code did in 1993, so a generation needs no preparation.
- **Built-in checks** set aside images that are flat, plain, dark, pale, noisy or near copies.
- **Contact sheets**: `npm run sheet` in `web/` draws a page of images, from chance or from a photo.
- **Automated tests at every push** (`.github/workflows/ci.yml`), and the rule that the backlog stays private.
- **Mock-ups** of the pool and of drawing techniques.
