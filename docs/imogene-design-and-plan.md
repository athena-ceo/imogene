<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Imogene: design and build plan

*Agreed by Harley, 2026-12-22. The image engine is being built first.*

## 1. The proposal in short

Imogene becomes a web application where people breed images and photo filters by choosing the ones they like. I
recommend building it in this order: the image engine first, then private evolutions, started from chance
or from your own photo, then words and the gene library. Shared, voted evolutions come late, but their groundwork is laid
from the start (Harley, 2026-12-22). A private evolution is enjoyable with one user; a voted one needs a crowd.

Keep Python, React, Postgres and Docker. **The server holds the genotypes and runs the evolution, in Python; the
browser grows each expression into an image** on the visitor's own graphics card (Harley, 2026-12-22).

A working mock-up of the main screen is in [`mockups/pool.html`](mockups/pool.html). Its images are really evolved.

The [survey of genetic art](genetic-art-survey.md) supports keeping the original idea and enriching what the expressions
can say. Its conclusions are included below.

## 2. What the material taught me

**The paper.** Three of Sims' points matter most for us:

- *Speed is the product.* People stay only if new images arrive faster than they could tune one by hand.
- *Slow and overgrown expressions must be removed before anyone sees them*, and mutation should shrink slightly more
  often than it grows, or expressions swell without getting better.
- *His future work is our roadmap*: momentum in the direction of past choices, asking for « more blue », and learning
  from the record of human choices. All three are now practical.

**The old source.** The code is marked 1993 and the files February 1994, so it was written before its release in 1995 (Harley, 2026-12-23).

| In the original | Consequence for the new version |
|---|---|
| 9 images, expressions two levels deep at creation, 20 functions and 5 end values | A larger brood and a much larger library |
| One number per pixel, looked up in one of many colour maps | The maps gave harmony. Free colour loses it unless we design it back in (section 4) |
| The image gene is commented out: « Sadly, not yet ready » | Photos are the feature the original never got; the 2010 Java version did |
| Every image starts with fitness 1, « to give them all a chance » | Ignored images still breed. Keep that for diversity, but make it a small, deliberate share |
| Crossover and mutation both raised to 100% | You seem to have found the first rates (80% and 50%) too timid |
| Genes hold hidden random values that the printed formula omits (circle centres, for instance) | A saved formula could not reproduce its image. Every value must be written in the formula |
| Noise drawn afresh at each pixel | Same problem. Noise must come from a seed stored in the expression |
| Too-complex offspring are retried up to ten times | Right idea; extend it to dull and noisy images |

## 3. Where I disagree with the overview, or see a risk

1. **« A filter for use in common photography apps » comes later.** What matters first is evolving a filter on your own
   photo inside Imogene (Harley, 2026-12-22). Other apps exchange only colour changes (`.cube` files), which cannot carry a
   warp, a blur or a texture. Export of colour-only filters moves to the last step, and is built only when someone who
   uses those apps can test it.
2. **Voting by a crowd tends towards the average.** Public evolutions are delayed (Harley, 2026-12-22); this is for when
   they come. If everybody's votes are added up, the odd, wonderful image loses
   to the pleasant one. In Picbreeder, the closest precedent, the notable
   images came from people continuing each other's work. So « continue from here » comes first and voting second. Also reserve
   part of each new generation for images that a few people loved, not only those many people liked.
3. **Empty rooms.** A vote with two voters is dull. Open with one or two public evolutions, not a list, and let a
   generation close after a number of votes *or* a time limit, whichever comes first.
4. **Raw genetic images are often ugly.** My first draft of the mock-up was neon stripes. Beauty needs to be designed
   in; it will not simply emerge. This is where I would spend the most care.
5. **Public photo uploads bring duties**: other people's faces, copyright, moderation, location data in the file.
   Uploaded photos should stay private to their owner. What gets published is the *filter*, shown on sample photos.
   Agreed (Harley, 2026-12-22).
6. **Giger pulls against « inviting ».** I would take his ribbed, grown structures as a detail and leave out the dread.
   Moebius gives the line and colour, Mucha the curves and framing.
   Agreed (Harley, 2026-12-22).
7. **Unusual controls have a price.** Use them where they carry the idea: the pool, the lineage, the genes. Sign-in,
   settings and forms stay ordinary, and everything works by keyboard and on a phone.

## 4. How the images are made beautiful

- **Three parts: form, light and colour.** Each is an expression of its own, and any one can be kept while the others
  vary. An evolution can also allow one free expression, as in 1991.
- **Colour that follows the inside.** The colour part reads the form's inner layers as well as its final value. Each image
  keeps to one related family, blended in a perceptual colour space (OKLab). Free red-green-blue mixing stays available as
  a gene but is rare by default.
- **Genes chosen for nature.** Beyond Sims' arithmetic: layered noise, cells, veins, ripples, petals and other
  symmetries, logarithmic spirals and ribs, warps within warps, even ink contours, relief. Strong single genes such as
  spirals and tiles are limited in number, because they can take over a pool.
- **Growth genes.** Patterns that develop over many small steps, with an expression deciding where they are fine and where
  they are broad. In my trials these looked the most alive.
- **Triage.** Every candidate is drawn very small first; flat, black, white, static-like or near-duplicate images are
  discarded and replaced (see « What gets shown » below). In one run of the mock-up, 31 of 79 candidates were thrown away before being shown.
- **A good first generation.** A curated collection of ancestors, bred by us, so that nobody starts from grey noise.
- **Smooth edges and fine grain**, with proper supersampling at export up to large print sizes. An expression has no
  resolution of its own, which is a real selling point.
- **No universal beauty score.** Built-in checks remove the dull, a person may add criteria of their own, and people
  choose the beautiful. Later, a model of each person's taste may
  suggest candidates to them, but never remove any.

### What gets shown, and who decides

Added after Harley's question of 2026-12-22. Two layers stand between breeding and the pool, and a third comes later.

**1. Built-in checks**, each with a plain name and a switch. They are simple measurements on a tiny drawing, made in the
browser at no cost.

| Check | Sets aside |
|---|---|
| **Too flat** | Almost no contrast |
| **Too dark, too pale** | Nearly all black or all white |
| **Static** | Neighbouring points jump about like television noise |
| **Too empty** | Hardly any detail |
| **Too alike** | Nearly the same as another image in the brood or as its parent |
| **Photo lost, photo unchanged** | Only when starting from a photo |

The mock-up has the first four, always on and invisible. The limits are my guesses: in step 1 Harley sorts a few
hundred images into « show » and « don't show », and the limits are set from that. Only the size and drawing-cost limits
cannot be switched off, because they keep the page from freezing.

**2. Your own criteria, in words**, for instance « calm, few colours, organic, nothing symmetrical ». An AI
reads the sentence once and shows what it understood, for the person to correct:

- what can be measured (few colours, mostly dark, not symmetrical) becomes a setting of the built-in kind, free and instant;
- what needs an eye (« organic »: like living things, from shells and coral to coats and camouflage) is judged by the AI, which looks at one sheet of about 24 candidates per generation.

Criteria **prefer** by default; a person can mark one as **required**. The « stranger » ignores the preferences, since AI
choosers are known to drift towards one kind of image (see the survey). « Set aside » opens the rejected images, each with its
reason, and any can be put back. If too few candidates pass, Imogene says so and fills the pool with the nearest.

**Cost and limits.** One sheet for Claude Haiku 5.5 is about 2,000 tokens in and 300 out: about $0.0004 per generation, or
$0.40 per thousand, at list prices and before any reasoning tokens. It will be slower than built-in checks; the delay and the
quality of its judgement are unmeasured. With a private photo, judging sends pictures of it to the AI service, so
that is said and agreed first.

**3. Learned taste, later** (Harley, 2026-12-22): a small neural network per person, trained on their choices over time,
with a shared one as the starting point.

- **Shared baseline.** Learns what people in general pick from a brood. A newcomer starts with it. It is trained only on
  choices whose owners agreed to share them, never on private photos.
- **Personal layer.** A small addition on top of the baseline, not a whole network each. It has little weight at first
  and gains it as choices accumulate, so ten choices do not pretend to be a taste.
- **What it learns from.** Comparisons within one brood: the images picked against those shown and passed over. Saving an
  image counts more than breeding from it, since people also breed from odd images to see what happens.
- **What it does.** Orders the spare candidates, so more of the twelve are likely to please. It fills only part of the pool:
  some places stay with chance, and the « stranger » ignores it, or the pool would narrow to what the person already liked.
- **Control.** A switch, a reset, and a way to delete what was learned.
- **Proof before use.** For each person, it must predict their most recent choices, which it has not seen, better than the
  baseline does. Until then it stays silent.

Expect the baseline to be weak. In the survey, computed measures could not predict an audience's taste, and an early
neural network trained on such choices was judged disappointing by its authors. The personal layer is the better bet, because
one person's taste is probably more consistent than a crowd's. That is my assumption, and how many choices it needs is unknown.

### Starting from a photo

A person gives Imogene a photo, and the first generation shows twelve different transformations of it. Breeding
continues as in any pool.

- **The photo is a picture in the language**, written `photo`. It can be warped, blurred or lit as a whole, or give its colour or
  brightness at a point. The filter is the
  expression; the photo is only what fills the gap. The same filter therefore applies to any other photo.
- **The photo stays in the family.** Every child must still use `photo`, or mating would soon breed it out.
- **Triage also compares each child with the photo**, and drops those that leave it unchanged or destroy it. « Stay
  close » to « surprise me » sets how recognisable it must remain.
- **Form, light and colour apply here too**: warp the photo, light it as relief, or recolour it, separately.
- **Result at full size**, on this photo or another. Photos stay private to their owner.

## 5. The product

| Place | What a person does there |
|---|---|
| **Pool** | Sees a brood of 12, picks favourites with the bud on each image, breeds. Can keep the form or the colours. One of the twelve is a « stranger », the most different candidate. Chooses which checks apply, and looks at what was set aside. Goes back to any earlier generation and starts a new branch. |
| **Look closer** | Touches an image: it becomes the heart of a flower, large and whole, with the rest of its generation as petals (Harley, 2026-12-26). Touching a petal swaps the two; dragging turns the flower; touching the heart chooses it. Its parents, family tree and formula are at hand. A button makes the heart as large as the screen, to name, keep, download or share it. |
| **Family tree** | From any image, sees every ancestor back to the first generation, smaller the further back (Harley, 2026-12-22). Opens any of them, and can continue breeding from it. |
| **New evolution** | Starts from chance, a photo, a saved image (later, one from the gallery), a formula, or a sentence such as « bronze coral at dusk ». Chooses allowed genes, or accepts a ready-made set. |
| **Public pools** (step 6) | Votes for as many images as they like; sees when the generation closes and what the last vote produced. |
| **Gallery** (step 6) | Browses published images and filters with their ancestry; branches from any of them. |
| **Genes** | Leafs through the function library, each with live samples and an adjustable example. |
| **Playground** | Writes or edits an expression in Lisp or as a tree of linked images; the image follows as they type. |
| **My garden** | Finds their evolutions, saved images, filters and private photos. |

**Family history is permanent.** Every image keeps its full descent: its parents, and what happened at its birth (which gene
changed, or which part came from which parent), so the tree can explain a likeness as well as show it. A saved image keeps
its ancestors even if its evolution is deleted; they are only expressions, a few hundred bytes each. The tree continues
across evolutions when one starts from a saved image. Starting from a photo, the photo is the root, shown to its owner only.
Trees dozens of generations deep will need the far past folded away; the mock-up has been checked to seven generations.

The focused view and the family tree work in the mock-up; saving, exporting and photos are not in it yet.

A visitor can breed a private pool without an account. Voting, saving and publishing need one. The interface is in
English and French; the Lisp names are the same in both, their descriptions are translated.

**The language** is Lisp, as in the paper:

```lisp
(image
  (form
    (add
      (ridge (invert (petals noise)))
      angle))
  (light
    (relief form 0.6))
  (colour
    (palette form midnightblue coral linen)))
```

Inside `light` and `colour`, the word `form` stands for the value the form has at that point.

**A formula is never shown as one long line** (Harley, 2026-12-22). What fits stays on one line; otherwise each argument gets
its own, two steps in. Functions, values and numbers have their own tones, brackets recede, and a colour's name is underlined in that colour. The layout adapts to the
width of the screen. In the playground, formulas are laid out the same way as they are typed, and matching brackets are
shown.

**Colours are written by name** when they have one: `coral`, not `#(1 0.498 0.314)` (Harley, 2026-12-22).

- The names are the standard web colours. They are part of the language: they can be typed, and they print back as typed.
- A name always means exactly that colour. A near match stays a vector, because calling it `coral` would change the image
  when the formula is read back. The playground may show the nearest name beside a vector, as a hint only.
- Exact matches would be rare by chance, so evolution favours them: new colours are drawn from the named ones, and a
  mutation usually moves to a neighbouring name before it drifts to an unnamed shade. In the mock-up, about 86% of the
  colours in random formulas after zero to seven mutations have a name.
- `tan` is left out, being also a function. Where one colour has two names, it prints with one of them.
- `palette` takes the colours it runs through, so it reads in names too. In the mock-up its last two values are still
  numeric settings, and stay vectors.

The pool shows no formulas; they are read in the flower. All this except the playground is in the mock-up.

**Every function says what it takes and what it gives** (Harley, 2026-12-22, from the Java version). A function can only
feed one that expects its kind of value:

| Type | What it is | Examples |
|---|---|---|
| **number** | One value at each point | `x`, `noise`, `ridge`, `add` |
| **place** | Where to look | `swirl`, `petals`, `invert` |
| **colour** | A colour at each point | `palette`, `dissolve` |
| **picture** | Something that can be looked at anywhere, not only at this point: a photo, or a whole expression drawn first | `photo`, `blur`, `growth` |

The three parts are this rule applied at the top: the form gives a number, the light a number, the colour a colour.

- **Mating exchanges like for like.** A branch is only replaced by one of the same type, so a child is always a valid
  expression, and a part keeps its role.
- **Changing type is a gene of its own**, such as `brightness` (colour to number) or `palette` (number to colour). Too
  strict a system would lose Sims' happy accidents, where anything can feed anything; these bridges keep them possible.
- **The free form** is one colour expression without the three parts. There, anything may feed anything, and values are
  converted automatically, as in 1991.
- **Underneath, every value travels as four numbers**, as in Harley's Java version (Harley, 2026-12-22). A number repeats itself, a
  place uses two, a colour uses three plus transparency. This is the graphics card's natural unit, it makes every
  conversion a fixed, simple rule, and it lets one ready-made program run any formula for the small triage images. The
  types are labels on top, which breeding respects. Pictures are the exception: they are drawn first, then looked up.
- **The playground offers only what fits**, and formulas can be coloured by type.

The 2010 Java code already evaluates genes in several ways (a number, a colour, a whole image), with « Multiple return
types » on its to-do list. The files I have do not yet check that types match, so the rule is designed afresh.
The general idea is known as strongly typed genetic programming (Montana, 1995). Step 1 measures its worth: the share of
candidates thrown away, and the variety of those kept, with and without types.

Functions that need neighbouring pixels (blur, edges, relief) and those that
move the picture (warp, swirl) are ordinary functions. An expression records the version of the gene library and every
random seed. A published gene is never changed, only superseded, so an image saved today still looks the same later.

**Motion** (Harley, 2026-12-24). An evolution is either still or moving. It is chosen when it begins, still unless one says
otherwise, and can be changed later without losing anything.

- How an image moves is a last part of its formula, which may be left out: `(motion (breathe 0.5 0.6))`. There are three
  rhythms, `wander`, `breathe` and `beat`, each with a pace and a reach. The settings of the genes swing around what is
  written, so an image sets off from its still self, and living tissue goes on growing.
- Motion is inherited beside the image: a brood holds the same images whether it moves or not.
- One image moves at a time, the one pointed at or opened. Twelve at once would be too much for the eye and for most
  graphics cards. On a phone, only the opened one moves. Nothing moves unasked where the device wants less motion.
- The garden, the images one keeps and the files one downloads are still for now.

**Where this may lead** (Harley, 2026-12-24): a garden could one day populate a world in three dimensions, in an engine such
as Unreal, which its owner inhabits. Evolved images and photos would be its textures; creatures evolved in three dimensions
would live there, with their movements, then their behaviour towards each other and towards people's avatars. Nothing is
built for it yet. What matters today is that formulas and motions stay plain data, defined in `genes.json` apart from the
browser's drawing code, so that another engine can read them.

**Variation** follows the paper's seven mutations and two kinds of mating, with choices recorded so that momentum can
be added. One control, from « stay close » to « surprise me », replaces the original's three settings.

## 6. Visual language: the tidal garden

The application is a rock pool at dusk. Images are the living things; everything else is water, stone and line.

| Element | Proposal |
|---|---|
| **Ground** | Water lit from above: teal `#176170` at the surface to ink blue `#0a1a30` below, with faint moving-water light. It replaces the first, dull green (Harley, 2026-12-22). It is itself an Imogene expression, still quiet enough for the images to carry the colour. |
| **Line and text** | Shell `#f3d9c4`, secondary text lichen `#b9cfc4`. |
| **Life** | Kelp `#7f9b63` for ancestry and growth; coral `#ee6a4d` for a choice and for the one main action. Nothing else is coral. |
| **Shape** | Each image lives in an irregular membrane, never two alike, with a fine even contour (Moebius). Opened, it becomes a full rectangle: nobody should judge a composition by its cropped middle. |
| **Ancestry** | A stem that grows upward with each generation and forks at a branch (Mucha's curves). |
| **Movement** | New images grow from a point; parents move to the stem. Two parents dissolve into their child, as in the paper's genetic cross-dissolve. Movement stops for people who ask for less of it. |
| **Detail** | Ribbing and segmented joints on the gene tree in the playground (Giger, gently). |
| **Type** | Federo for titles: drawn, slightly art nouveau. Alegreya Sans for reading. A plain monospaced face for Lisp. |

**Other environments, later** (Harley, 2026-12-22): forest, desert, grassland, mountains. Each is one expression for the ground and
one set of colours, so the interface never names a colour directly from step 2 on. They arrive in step 7.

The mock-up shows the pool on a computer and a phone. The other places need their own mock-ups before they are built.

## 7. Technology

| Part | Choice | Why |
|---|---|---|
| Drawing | WebGL 2 in the visitor's browser | Works everywhere today. The newer WebGPU was still incomplete on Firefox for Linux and Android in the latest status I found. The drawing code is isolated so it can be added. |
| Genetic engine | Python library `imogene-genome`, MIT, in `genome/` until it is stable enough for its own repository | Grammar, types, parser, random generation, mutation, mating, size and cost limits. Works on expressions only; it never draws. |
| Drawing library | TypeScript package in the application | Turns an expression tree into graphics code, draws it, and measures whether it is flat, noisy or dull. |
| Gene catalogue | One data file read by both | Each gene's name, the types it takes and gives, cost and drawing code, described once, so the two sides cannot drift. |
| Interface | React, TypeScript, Vite | As in the other projects. |
| Server | Python, FastAPI, Alembic | Accounts, evolutions, votes, gallery, calls to the AI. Calls the genetic engine and stores every generation. |
| Database | Postgres | An expression is a few hundred bytes. Images can always be redrawn; only thumbnails and private photos are stored, as files. |
| Public generations (step 6) | A worker container: the genetic engine, plus the drawing library in a headless browser | Breeds when a vote closes, discards dull images and makes the thumbnails with nobody watching. |
| Words to seeds | Claude, expressions checked by the parser and by triage | See below. |
| Running it | `imogene.sh`, Docker compose, ports 8070 and 3070, `apps.athenadecisions.com/imogene/` | Same pattern as xCape; no sibling project uses these ports. |

**How a generation is born.** The person's choices go to the server, which breeds more children than needed, about 30,
and sends their expressions, a few kilobytes in all. The browser draws them very small, drops the dull ones, shows the
best 12 and tells the server which. The server records that generation. If too few survive, it is asked for more.
The playground sends its text to the server, which parses it and returns the tree or the error.

**Why not draw on the server too?** I measured the mock-up on this MacBook Pro (M4 Pro):

| | With the graphics card | In software, as on a server without one |
|---|---|---|
| Breed, sort and draw a generation of 12 | 0.9 to 1.7 s | 2.6 to 4.6 s |
| Draw one image at 1920 × 1200 | 0.02 s | 2.4 s |

These are a few runs on one fast machine. They show that a server without a graphics card can handle an occasional
public generation, but not many people breeding at once.

**The main technical risk** is also in that table. Drawing is almost free; most of the time goes into preparing each
new expression for the graphics card. The remedy to try first is the one the 1993 program used: turn expressions
into byte code (it gained 15 to 20% then, by its own comments; the reason here is different, to avoid preparing each
expression separately) run by one ready-made program, for the small triage images, and prepare only the twelve survivors, in
parallel. Growth genes add a second question: they took about 2 s in plain code, without the graphics card, and must be
measured on it before they enter the pool. Target: a new generation visible in under half a second on a recent laptop.

**Cost of words to seeds.** Assuming 3,000 tokens in and 2,000 out per request, at today's list prices, one request
costs about $0.03 with Claude Sonnet 5.6 and about $0.001 with Claude Haiku 5.5. I would compare both on the same
twenty sentences, start with the cheaper if the images hold up, and limit requests per person.

**What is stored:** person; evolution (owner, private or public, allowed genes, settings); generation (parent
generation, closing rule); individual (expression, parents, what changed at birth, library version); choice (person, individual, time); saved
item (image or filter, publication state); private photo; from step 6, report. Each breeding is saved on the server as it happens.
Choices are kept from the first day, since they cannot be reconstructed later.

**Safety:** expressions are parsed as data and limited in size and cost, never run as code. Location data is removed
from photos on arrival. Reports and removal exist before public pools open.

## 8. Building it

Each step ends with something you can use. Size is relative.

| Step | Contents | Done when | Size |
|---|---|---|---|
| **0. Design** | Your decisions below; mock-ups of new evolution and of saving and exporting (the focused view is in the mock-up); later screens are mocked up before their own step | You have agreed the screens | Small |
| **1. Engine** | `imogene-genome` in Python: language, mutation, mating. Drawing library in TypeScript: form, light and colour, about 40 genes including growth, a photo as a value, built-in checks set from Harley's sorting, contact-sheet tool | A page of 100 random first-generation images holds few you would call ugly, a second page made from one photo shows varied and recognisable results, and a generation appears in under half a second | Large; the riskiest step |
| **2. Private pools, from chance or from a photo** | Project skeleton, `imogene.sh`, accounts, pool, ancestors to start from, your own photo as a seed, switches for the checks and the « set aside » view, applying a filter to another photo, ancestry, saving, image export, expression editor in text form; closed preview online | You can evolve, leave, return on the other Mac and export a print-size image; a filter bred on one of your photos works on another at full size | Large |
| **3. Richer filters** | Photos that steer growth, brush- and ink-like genes that follow the photo's contours, two photos in one expression | Filters can redraw a photo, not only distort or recolour it | Medium |
| **4. Words** | Description to first generation, « more blue » on an existing image, your own criteria in words | Twenty test sentences give usable broods at a known cost; the AI's choices for ten criteria agree with a person's more often than chance picks do | Medium |
| **5. Genes and playground** | Gene library with live samples, tree editor | Someone who does not know Lisp can build a filter | Medium |
| **6. Public life** | Gallery and branching first, then voting and the worker; reports and removal | Strangers can continue each other's images and vote, and a generation closes and breeds by itself | Large |
| **7. Motion and taste** | Evolutions whose images move (done, see « Motion »), cross-dissolves, video export, momentum, learned taste (personal and shared), fractal flames, other environments, exhibition mode, `.cube` export | Decided once real choices exist | Open |

**Groundwork for public evolutions and learned taste, laid in step 2.** These cost little now and would be painful to add later:

- every evolution has an owner and a visibility, always private for now;
- a choice records who made it, when, and everything else shown beside it, so one person's picks and many people's votes
  are the same thing, and taste can be learned from both;
- every image records its parents and where it was continued from, across evolutions;
- the server breeds each generation and enforces who may see what.

Not built until step 6: the gallery, voting, the worker that breeds unattended, reports and removal.

**Checks throughout.** Random expressions by the thousand must parse, print and parse back unchanged, and every mutation and mating must give
a correctly typed one; every gene must
draw without error; a fixed set of expressions is compared with reference pictures within a small tolerance, because
graphics cards differ slightly; the main journeys run in a real browser, on computer and phone sizes. All of it runs
at every push (Harley, 2026-12-22): what draws on the Mac, just before it, and the rest on GitHub (Harley, 2026-12-24).

## 9. Decisions for Harley

1. **Private pools before public voting.** Decided by Harley, 2026-12-22: groundwork from the start, public evolutions late.
2. **Evolution on the server in Python; drawing in the browser in TypeScript, on the graphics card.** Decided, 2026-12-22.
3. **The tidal garden.** Agreed, with a livelier ground; other environments later. Decided, 2026-12-22.
4. **Licence.** MIT for `imogene-genome`; the application's code stays visible with rights reserved until Harley decides
   otherwise. Decided, 2026-12-22.
5. **The files that name Nitsan Seniak.** Nitsan agrees to the use of anything from that period (Harley, 2026-12-22). The original
   Imogene was Harley's own project; who wrote its two byte-code files is being confirmed (Harley, 2026-12-23). The four files are now
   in `original/`, in both the 1994 and 1998 versions, with a fifth that the 1998 version split off.
6. **Images in three parts, form, light and colour.** Agreed, together with typed functions (Harley, 2026-12-22). The free form
   stays available.

Nothing is left open. The next step is step 0: mock-ups of starting an evolution, and of saving and exporting.

## Sources

- Karl Sims, [Artificial Evolution for Computer Graphics](https://www.karlsims.com/papers/SimsSiggraph91.pdf), 1991
- David Montana, [Strongly Typed Genetic Programming](https://gpbib.cs.ucl.ac.uk/gp-html/montana_stgpEC.html), 1995 (abstract)
- [WebGPU support by browser](https://web.dev/blog/webgpu-supported-major-browsers), web.dev
- Importing `.cube` files (for the later export): [Affinity](https://affinity.help/photoipad/English.lproj/pages/Appendix/importingLUTs.html),
  [Photoshop](https://phlearn.com/magazine/apply-color-grading-lut-different-programs/),
  [Lightroom Classic](https://community.adobe.com/questions-680/how-do-you-use-cube-files-in-lightroom-910660)
- [Claude prices](https://platform.claude.com/docs/en/about-claude/pricing) and
  [how images are counted](https://platform.claude.com/docs/en/build-with-claude/vision)
