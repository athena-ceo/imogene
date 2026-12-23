<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Imogene

Evolve images. Imogene shows a generation of pictures, each grown from a small mathematical expression; you pick the
ones you like, and they breed the next generation.

The first Imogene was Windows freeware written by Harley Davis in 1993, inspired by Karl Sims' *Genetic Images*
exhibit at the Centre Pompidou. This repository is its new version: a multi-user web application for evolving both
images and image filters.

**Status:** evolving, looking closer, keeping images and a garden of one's own, on your own computer; not online yet.

```bash
./imogene.sh start    # then open http://localhost:3070
```

- [`docs/imogene-initial-overview.docx`](docs/imogene-initial-overview.docx) — the vision
- [`docs/imogene-design-and-plan.md`](docs/imogene-design-and-plan.md) — the design, and the order it is built in
- [`docs/genetic-art-survey.md`](docs/genetic-art-survey.md) — other ways of making art by evolution, and what Imogene takes from them
- [`genome/`](genome/README.md) — the genetic engine, in Python, MIT licence
- `server/` — accounts, evolutions and photos, in Python with Postgres
- `web/` — the screens and the drawing library, in TypeScript; `npm run sheet` there draws a page of images
- [`original/`](original/README.md) — source code of the earlier versions
- [`Papers/`](Papers/README.md) — the paper the technique comes from
