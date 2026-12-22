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
- **Subjects**: two genes, `island` and `horizon`, and a third of first images built around one large shape on a calmer
  ground, so that fewer are only texture.
- **Mock-ups** of starting an evolution and of keeping an image (`docs/mockups/begin.html`), drawn by the real engine.
  The engine's command line can be given the only genes allowed.
- **Nitsan Seniak's byte-code files** (1994 and 1998) added to `original/`, unchanged.
- **No more flat cut-outs**: a large shape in a first image always has texture inside, relief, and muted, related colours
  around it. `npm run sheet -- --formulas` prints the formula of each image on the page.
- **A turning double helix** for slow moments (`web/src/helix.ts`), its rungs in the colours of the images concerned;
  shown in the mock-up.
- **The application** (`server/`, `web/src/screens/`): private evolutions, in English and French. Start from chance (with
  a character: living tissue, land and sky, ink and line, geometry), a photo, a kept image or a formula; breed; go back
  to any generation and take another way; look closer, with the family tree and the formula; keep an image and download
  it up to A3. A visitor's work is saved from the first evolution; keeping needs an account. Photos lose their hidden
  data on arrival and are served only to their owner.
- **`./imogene.sh`** starts everything with Docker; the server and the whole path in a browser, at computer and phone
  sizes, are tested at every push.
- **Formula mistakes carry a code** beside their English message, so that the screens explain them in French too.
- **Mock-up** of signing in, the garden (evolutions as plants, kept images, photos) and the images set aside
  (`docs/mockups/garden.html`).
- **Browser tests on GitHub** draw fewer pixels, as its machines have no graphics card.
- **Browser tests on GitHub** grow tissue in fewer steps: each step is slow without a graphics card.
