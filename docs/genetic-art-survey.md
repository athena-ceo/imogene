<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Genetic art survey: what to take, and what to leave

*For Harley, 2026-12-22. Companion to [the design and build plan](imogene-design-and-plan.md).*

## 1. What I conclude

**The original germ is still the right one.** A person chooses among images grown from Lisp expressions, and the chosen
ones breed. Nothing I read gives a reason to replace that. What the later work improves is what the expressions can say,
and how people find their way.

Four changes would do the most for the images:

1. **Give each image three parts: form, light and colour.** Each is an expression. Any one can be kept while the
   others vary.
2. **Let colour follow the image's inner layers**, not only its final value.
3. **Add growth genes**, in which a pattern develops over many small steps and an expression steers it.
4. **Start from good ancestors and make branching central.** It matters more than voting.

Sims had already named several of the ingredients. His 1991 function list includes relief (`bump`), fractals (`ifs`),
band-pass and warps, and he suggested evolving rules for cellular automata. These additions stay in the family.

## 2. Twelve techniques, tried

The images are in [`mockups/techniques.html`](mockups/techniques.html), drawn when the page opens. I wrote each formula
by hand to see what the technique can give, so they show potential, not what evolution will find by itself. « Raw
formula » is my own example of unguided colour, not one of Sims' images.

| Technique | What I saw | Verdict |
|---|---|---|
| Raw formula | Neon bands, hard to compose | Keep possible, make rare |
| Warp within warp | Marble, smoke, geology from one noise function | **Adopt** |
| Colour from the inside | The same grey image gains depth and regions | **Adopt**; the biggest gain for the least work |
| Same shape, new colour | A second mood without losing the form | **Adopt** as « keep the form » |
| Relief and light | Smooth forms look like cast metal or skin. On rough noise it looked like mud | **Adopt**, with smoothing |
| Growth law | A ribbed shell from a logarithmic spiral. The most Giger-like, and beautiful | **Adopt** |
| Even ink line | Flat areas with a steady contour, close to Moebius. Busy on rough forms | **Adopt**, for smooth forms |
| Fractal with a trap | Rich, but instantly recognisable as a fractal | **Adopt sparingly** |
| Veins and cells | Leaf and skin; good inside other forms | **Adopt** |
| Fractal flame | Luminous and delicate, but a different kind of drawing | **Later** |
| Turing growth | The most alive of all; looks like a microscope image | **Adopt** |
| Growth steered by a formula | Large folds in one place, fine tissue in another, as the formula decides | **Adopt**; the most promising new idea |

**Cost.** On this MacBook Pro the formula images mostly took 0.05 to 0.1 s each at 480 × 480 when new, and
about 0.01 s once the browser had them prepared. The two growth images took about 2 s, in plain unoptimised code that does not use the graphics card. Growth must move to
the graphics card to fit a pool of twelve. I have not measured that yet.

## 3. What each line of work teaches

**Fractal flames and Electric Sheep** (Scott Draves, from 1992 and 1999). Two tricks make them glow: brightness follows
the *logarithm* of how often a point is visited, and colour follows the path taken to reach it. The second is what
« colour from the inside » borrows. Their genome is a list of numbers rather than a formula. Votes drive the evolution,
and hand-made sheep can join the flock.

**Multi-scale Turing patterns** (Jonathan McCabe, 2010). At every point, several scales compete, and the one with the
least variation makes a small change. The relief is, in McCabe's words, « an accident ». McCabe proposed breeding the
settings by aesthetic selection as future work. Steering the scale with an evolved expression goes one step further; I
have not seen it done, but did not search exhaustively.

**Picbreeder** (Kenneth Stanley and colleagues). People publish images and others continue from them.

- A published skull took 74 generations and a butterfly 90. Yet half of the human sessions lasted 11 generations or
  fewer. Depth comes from people building on each other's images.
- Twenty automatic attempts to evolve the skull again, of 30,000 generations each, all failed. Interesting images are
  found on the way to something else, so « make me a skull » is the wrong use of evolution.
- Colour and structure could be varied separately, and first images were biased so that colour followed form.

**Novelty on request** (Woolley and Stanley, 2012). In a maze-solving test, people could ask for one generation of the
*most different* candidates. They used it about half the time and solved the task with a third or fewer of the trials
needed by automatic novelty search. It was not tested on art.

**AI as the chooser** (Sakana AI and others, 2026). AI agents replayed Picbreeder. They kept returning to the same kinds
of image and refined more than they leapt. Mixed personalities helped.

**NEvAr** (Penousal Machado, Juan Romero and colleagues, 2005). Discarding images that are too simple or too complex
before anyone sees them worked very well, as our mock-up also found. Saved images make better starts than chance. Their
fully automatic version converged too early and handled colour badly.

**Can a formula measure beauty?** Not in general. McCormack and Cruz Gambardella (2022) found that a complexity measure
matched one artist's scores closely on one collection (correlation 0.87), less well on others, and could not predict
what an audience of 201 would like. Den Heijer and Eiben (2010) found that each measure imposes a style of its own.
So: use measures to remove the dull, never to rank the beautiful.

**Evolved filters** (Neufeld, Ross and Ralph; Lewis). Filters have been bred both automatically and by choice on live
video. One useful measure: many paintings show a bell-shaped distribution of colour changes. I would try it as one
warning sign among others, given the finding above.

**Evolvotron** (free software descended from the same idea). It offers « recolour », « warp » and « lock » as separate
actions, and heat controls for how far to mutate. Its manual warns that spirals, grids and tiles can trap the search,
because they are strong single genes. We need a limit on how often such genes appear.

**Latham and Todd, *Mutator* and *FormGrow*.** Horns, ribs and shells grown by repetition with gradual change, with the
artist as gardener. Our « growth law » genes follow that idea in two dimensions. I found no readable primary source, so
this rests on your survey and a short encyclopaedia entry.

**Sims' *Genetic Images*, 1993.** Sixteen screens in an arc; visitors stood in front of the images they liked. Standing
still was the vote.

## 4. Ideas we had missed

| Idea | What a person would see | When |
|---|---|---|
| **Keep the form / keep the colours** | Two switches beside « breed » | Step 2 |
| **The stranger** | One of the twelve is deliberately the most different candidate from the rest | Step 2 |
| **Ancestors** | A new pool starts from chosen, already beautiful forebears | Step 2 |
| **Growing before your eyes** | Opened growth images develop from a seed to their final state | Step 2 |
| **A photo that steers growth** | Tissue is fine where the photo is detailed and broad where it is calm. *Tried: it follows light and dark* | Step 3 |
| **Branch first, vote second** | Every published image has « continue from here » | Step 6 |
| **Exhibition mode** | A wall of images where lingering is the choice, in homage to 1993 | Step 7 |

## 5. What I would leave out

- **Neural image generators as the artist.** They would replace the germ. An AI may suggest first expressions from a
  sentence, as already planned; people do the choosing.
- **An automatic beauty score** that ranks or breeds without a person.
- **Three-dimensional sculpture.** Relief and growth give much of the organic feeling in two dimensions.
- **Borrowed flame code or sheep.** The Electric Sheep client is under the GPL and the computer-made sheep are
  non-commercial. We would write our own from the published method.

## 6. Limits of this survey

I read in full or in large part: Sims 1991, McCabe 2010, NEvAr 2005, and the Evolvotron manual. For the papers on
Picbreeder, novelty and complexity, and the pages on flames and Sims' exhibit, I worked from extracts and summaries.
The filter papers and den Heijer and Eiben I know only from abstracts or search summaries. I could not open the 2025
special issue you linked (it asks for a login), so nothing here comes from it.

## Sources

- Karl Sims, [Artificial Evolution for Computer Graphics](https://www.karlsims.com/papers/SimsSiggraph91.pdf), 1991;
  [Genetic Images](https://www.karlsims.com/genetic-images.html), 1993
- [Fractal flame](https://en.wikipedia.org/wiki/Fractal_flame) and
  [Electric Sheep](https://en.wikipedia.org/wiki/Electric_Sheep), Wikipedia
- McCabe, [Cyclic Symmetric Multi-Scale Turing Patterns](https://static1.bridgesmathart.org/2010/cdrom/proceedings/93/paper_93.pdf), 2010;
  Ricky Reusser's [browser version](https://rreusser.github.io/notebooks/multiscale-turing-patterns)
- Inigo Quilez, [Domain warping](https://iquilezles.org/articles/warp) and
  [Geometric orbit traps](https://iquilezles.org/articles/ftrapsgeometric)
- Woolley and Stanley, [Combining Novelty Search with Interactive Evolution](https://arxiv.org/pdf/1207.6682), 2012
- [Replicating Picbreeder with Large Vision-Language Models](https://arxiv.org/abs/2605.23908), 2026, and
  [Sakana AI's account](https://sakana.ai/picbreeder-ai/)
- [Partially Interactive Evolutionary Artists](https://cdv.dei.uc.pt/wp-content/uploads/2014/03/mrcs05.pdf) (NEvAr), 2005
- McCormack and Cruz Gambardella, [Complexity and Aesthetics in Generative and Evolutionary Art](https://arxiv.org/abs/2201.01470), 2022
- den Heijer and Eiben, [Comparing Aesthetic Measures for Evolutionary Art](https://gpbib.cs.ucl.ac.uk/gp-html/Heijer_2010_EvoMUSART.html), 2010 (abstract)
- Ross, Ralph and Zong, [colour-gradient model of aesthetics](https://axon.cs.byu.edu/Dan/673/papers/ross.pdf), 2006 (summary);
  Lewis, [Video Filter Evolution](https://accad.osu.edu/research-gallery/video-filter-evolution)
- [Evolvotron manual](https://sources.debian.org/data/main/e/evolvotron/0.7.1-4/evolvotron.html)
- William Latham, [Wikipedia](https://en.wikipedia.org/wiki/William_Latham_(computer_scientist))
