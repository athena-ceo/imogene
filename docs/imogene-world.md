<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# The world: an island grown from a garden

The images of a garden become a place its owner walks in, in the browser. The full comparison of engines, with its sources,
is in the [design and roadmap](https://claude.ai/artifact/Sri3DFRN4swYXjN6yrYT9Z) (private).

## Agreed (Harley, 2026-12-24)

- Any practical browser engine rather than Unreal. The first island, drawn with three.js, was judged and kept.
- The order: the island, creatures, their behaviour, other people.
- Formulas and motion stay independent of the drawing code, so that another engine could read them.

## Proposed

- Imogene proposes what each image becomes; the person can change it.
- A visitor never sees an image made from a private photo, only its filter on a sample picture. The server enforces it.

## How an image becomes a surface

Its **form** is the relief, its **colour** the colour, and its **light** gives way to the sun of the island
(`web/src/world/skins.ts`). A still image is drawn once; a moving one is redrawn as it is watched, a few at a time.
Growth and diffusion need many passes, so they cannot be computed point by point on the surface.

## What each step must prove before the next

1. **The island**: gardens nobody chose by hand make beautiful islands, smoothly on a mid-range phone, and people return.
2. **Creatures**, their bodies and movements evolved together, with images as skins: a short evolution looks alive, and no
   two give the same animal.
3. **Behaviour**, with predators, prey and camouflage: camouflage emerges, and the world stays varied by itself.
4. **Other people**: owners want visitors, private images stay private, the cost of a shared island is known.

## The first island

A sketch, outside the application and in English only: its words move to `web/src/words.ts` when it enters the application.
Its garden is a sample, in `web/tools/world/garden.txt`, not Harley's. In `web/`:

- `node tools/world/garden.mjs` reads the garden again after a change;
- `node tools/world/build.mjs` makes one page that opens by itself, `imogene-island.html`;
- with `npm run dev`, the island is at `/world.html`.

The rules of the land and of walking (`land.ts`) know nothing of three.js. Not yet tried: a real phone, Safari.
