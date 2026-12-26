<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# The world: an island grown from a garden

The images of a garden become a place its owner walks in, in the browser. The full comparison of engines, with its sources,
is in the [design and roadmap](https://claude.ai/artifact/Sri3DFRN4swYXjN6yrYT9Z) (private).

## Agreed (Harley, 2026-12-24)

- Any practical browser engine rather than Unreal. The first island, drawn with three.js, was judged and kept.
- The order: the island, creatures, their behaviour, other people.
- Formulas and motion stay independent of the drawing code, so that another engine could read them.

- Imogene proposes what each image becomes; the person can change it, from the image or from the thing that wears it.
- A visitor never sees an image made from a private photo, only its filter on a sample picture. The server enforces it.
  (For later: nobody visits yet.)
- Each person has an island of their own (Harley, 2026-12-25), and can have another, by chance or in the form of an image
  they kept. The images they placed themselves stay, those Imogene had placed do not (2026-12-26); the land that is replaced
  is gone. An image changes only the form of the land.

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

## The island in the application

It is the third side of the garden, at `/garden/island`, `/garden/island/ashore` once ashore, and `/garden/island/reshape` while
another land is tried. It needs an account.

- **The land comes from one number**: its shape, its climate, what grows there, what stands on its summit and the images that grow
  wild (`nature.ts`, `climates.ts`, `wilds.ts`). It is that of the person until they reshape it; then table `island` keeps the
  one they chose. An island is thus the same at every visit, as long as what is made of the number stays the same.
- **From an image**, what is light rises and what is dark lies under the sea. The browser reads its heights
  (`isle.ts`) and the server keeps them, 128 by 128, since graphics cards differ and the image may leave the garden. The
  heights of an image made from a private photo are read from its filter on the sample picture, even for its owner.
- **Any image makes an island one can walk on** (`terrain.ts`): the beach, the summit, the grove, the meadow and the cove are
  found on the land, and paths laid between them. A form that allows none of it gives way little by little to gentle hills.
- **What is stored of its images** is only what the person chose themselves: table `worn`, one image for a place, kept or Imogene's own. The rest is worked
  out by the browser at each visit, from the images in the order they were kept (`propose` in `web/src/world/places.ts`): an
  image takes one to four places, those its detail and its tissue suit, and one more image changes at most four of them.
- **What nothing suits stays wild**: it wears an image that grew with the land, as the whole island does before anything is
  kept. They come from the forms of `web/tools/world/forms.txt`, in the colours of the climate; `node tools/world/forms.mjs`
  reads them again after a change. The 17 images of `garden.txt` (`garden.mjs`) are Imogene's own, which any place can wear.
- **The creatures live on the beach of the same island**, wearing the same images (`web/src/creatures/shore.ts`).
- `World` (`web/src/world/world.ts`) is all that the screens know of the drawing. It is only fetched when the island opens,
  and gives the graphics card back when it closes. On a small screen the images are drawn at half the size.
- `/world.html`, with `npm run dev`, is the island without a screen or an account: the tests of what is drawn use it. On
  GitHub, `web/tests/flat.ts` stands in for it.

- Keys, mouse and fingers are heard in one place (`hands.ts`; the walking stick of a phone is `stick.ts`), and move whoever walks (`walk.ts`) or looks from the air
  (`flight.ts`). A hand is only shown where dragging does something.

The rules of the land, of walking and of what suits what (`land.ts`, `places.ts`) know nothing of three.js. Not yet tried: a
real phone, Safari.
