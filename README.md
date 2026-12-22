<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Imogene

Evolve images. Imogene shows a generation of pictures, each grown from a small mathematical expression; you pick the
ones you like, and they breed the next generation.

The first Imogene was Windows freeware written by Harley Davis in 1993, inspired by Karl Sims' *Genetic Images*
exhibit at the Centre Pompidou. This repository is its new version: a multi-user web application for evolving both
images and image filters.

**Status:** the image engine works; the application around it is next. There is nothing to run yet but its tools.

- [`docs/imogene-initial-overview.docx`](docs/imogene-initial-overview.docx) — the vision
- [`docs/imogene-design-and-plan.md`](docs/imogene-design-and-plan.md) — the design, and the order it is built in
- [`docs/genetic-art-survey.md`](docs/genetic-art-survey.md) — other ways of making art by evolution, and what Imogene takes from them
- [`genome/`](genome/README.md) — the genetic engine, in Python, MIT licence
- `web/` — the drawing library, in TypeScript; `npm run sheet` there draws a page of images
- [`original/`](original/README.md) — source code of the earlier versions
- [`Papers/`](Papers/README.md) — the paper the technique comes from
