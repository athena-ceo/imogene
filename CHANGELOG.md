<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# Changelog

## [Unreleased]

### 2027-01-02

- **Creatures and plants are chosen and bred as images are.** Someone trying Imogene could find how to breed images, and not creatures. The menagerie
  now opens on everybody's portrait at once, by place: on land, in the air, in the sea, in the meadow, on the seabed (mock-up agreed first).
  - Images, creatures and plants share one flower (`web/src/screens/Flower.tsx`) and one way to choose (`web/src/screens/Choosing.tsx`):
    a + on each, the faces of those that are chosen at the foot of the screen, and a Breed button that is always there, greyed until one is chosen,
    with a sentence that says how to begin.
  - The young are the next generation: they take the same place, are chosen with the same +, and « All of them » leads back.
  - The beach, the sky, the sea and the gardens in three dimensions are one touch away: « See them walk », or « See it walk » in the menu of one.
  - Three creatures or more can be bred together: each young one has two of them for parents, and nobody is left out (`web/src/creatures/pairs.ts`).
  - Plants too, up to four; on the seabed one at a time, since those can't be crossed. They have six young, not three, and two of the same litter
    can be crossed (`web/src/rooted/siblings.ts`). The young one that is bred from is kept in its parent's place, and any other can be kept by its menu.
  - Land and air have their own places, since what walks and what flies can't be crossed.
  - Portraits of plants are taken like those of creatures, one after the other, and kept for the visit.

### 2027-01-01

- « What it is » opens with what Imogene is, and no longer with what happens in it (Harley): a playground, what one does there, then artificial evolution,
  AE, next to AI.
- The opening page no longer says « No account needed » (Harley).
- In the flower, the keyboard stays on the petal where it is when the page changes size. It went back to the heart, so that *Enter* could choose
  the heart instead of bringing the petal there (`web/src/screens/Flower.tsx`). The test of a reef and a ruin pauses life before it looks at one.
- **Creatures of the air** (Harley: « yes, just the bumblebee needed fixing for now », to the samples). Eight first creatures fly: after a gull, a
  *Pteranodon*, a bat, *Microraptor*, *Meganeura*, a butterfly, a bumblebee, and a jellyfish that no sea ever had (`web/src/creatures/flyers.ts`).
  - Only the air on their wings lifts them: each ring of a wing is pushed by the air it meets (`Life.air`). Evolution found how each one beats, with two
    new genes, how often and how far up the nose is, and one that turns a wing about its length as it beats.
  - What is built in: denser air and light bodies, balance, and a pilot that decides when to beat, lean, climb and land (`web/src/creatures/flight.ts`).
  - One body, held in two ways: wings folded and legs down on the ground, or wings open and legs drawn up. It walks, leaps, flies and comes down.
  - The menagerie has a fifth button, « In the air »: the beach seen with an eye on the sky. They make way for one another. Their small portraits are taken
    in flight. A young one is judged in the air as well as on its feet; 140 of 192 bred by chance could fly.
  - They don't go to the island, have no young with those of the land or the sea, and Claude doesn't write them from words yet. Animals of the land and the
    sea are born and move exactly as before.
  - The guide has a section on them, with its sources. A new skin, « Bumblebee ».
- **A garden in the meadow** (Harley: « Are the land plants evolved as the sea "plants" are? », and « fantastic, build it » to the samples). Sixteen kinds:
  six trees, four flowers, a fern, two grasses, two cacti and a rosette (`web/src/flora`).
  - All of them have the same 62 genes in five parts, so any two can be crossed: each part comes whole from one parent, or lies between the two.
  - Trees shape themselves: buds share what the root sends up by the light that each of them gets (Pałubicki and others, 2009; Borchert and Honda, 1984).
    Petals are grown by the code of leaves (Goethe), and seeds stand a golden angle apart (Vogel).
  - The menagerie has a fourth button, « In the meadow », with a few land animals among the plants. *Breed* shows three young, or crosses with another.
  - What one breeds is kept by its births, as on the seabed (`/api/rooted`, which takes the place of `/api/seabed`). A cross keeps its mate as it was
    that day. The seabed and the meadow share one garden, one screen and one menu (`web/src/rooted/garden.ts`, `web/src/screens/Rooted.tsx`).
  - Those that are compared stand side by side by their true widths, so that a cactus is seen next to a tree, on a phone in two rows.
  - Those that someone bred grow on their island too, three of each (one on a phone), among what was there already and always in the same places. They are
    drawn with about half the triangles: all sixteen kinds add 18% to what an island draws. A touch on one leads back to it in the meadow (`web/src/world/grove.ts`).
  - Nothing eats them yet, and they don't evolve by themselves.
  - The guide has a section on them, with its sources.
- **A « ? » at the top of every page** (Harley: « button icons on all the pages that go to the appropriate section of the Guide /
  Ideas (or pops up the section for a quick read) »), in place of the word « Guide ». It pops up what the guide says of that page,
  in the guide's own words, with links to the ideas behind it and to the whole guide, which open at the right part
  (`web/src/Help.tsx`).
- **« Ideas behind it » has a table of contents** (Harley: « very good but long »), which says which part one is reading: beside
  the text where there is room, and elsewhere in a bar that stays at the top and opens. Each part has an address of its own that
  can be shared, and a page of the guide that one comes back to is found as it was left (`web/src/screens/Contents.tsx`).
- **Play first, sign up later** (Harley: « I would like to allow them to play around before having to sign up », at no cost « until they sign up »).
  Anyone grows and breeds images without an account. Keeping one, photos, words, creatures, the island and the album need « a garden of your own », which
  says so where it is offered and brings along everything that was grown.
  - It replaces the invitations and the 20 places of the beta (Harley: « we can forget the beta places »), with one switch for new accounts on the People
    screen. `./imogene.sh invite` and `INVITED_ONLY` are gone. Migration 0031 drops what was kept of them.
  - Nothing a guest does reaches Claude: every call passes `claude.count`, which refuses whoever has no account. A test goes through every address of the
    server and fails if a new one is neither on the list of what guests may do nor behind an account.
  - What a guest grew is erased 30 days after their last visit (`leaving.sweep`). Whoever has no account may ask for 120 things a minute from one place on
    the network, and the limit on accounts opened from one place now also holds for whoever played first.
- **History** (Harley: « make people consent to have an account so B will work », then « ok » to a box that nobody has to tick, and « It's good, build it »
  to the mock-up): the admin sees what a member does, visit by visit, if that member ticked the box at sign-up or turned on the switch in their garden.
  - Each step is one of a few words (`server/app/history.py`), noted in the same transaction as what was done, and never says with which image, photo or
    words. Only pages opened, litters bred and images shared are told by the browser (`web/src/history.ts`), which sends nothing of anyone else.
  - Turning the switch off erases the steps at once; each is erased after a year, and all of them with the account. Nothing from before the yes is there.
    Migration 0032. « Your data » says all this.
- **Activity** (Harley: « good tracking of user activity [...] available to the admin user »): how far newcomers get, who comes each day, what makes them
  join and what members make, over 7 days, 30 days or since the start (`server/app/activity.py`, table `tally`). Only totals of a day are kept, for 25
  months, and they name nobody. « Your data » says so, and no longer that nothing is followed.
- **A garden on the seabed** (Harley: « The ocean needs some plant life too and maybe some static animal life (coral, anemones, etc) », and « Excellent »
  to the samples). Fourteen kinds stay in one place among the swimmers: kelp, sea grass, sea grapes, a red weed, staghorn, table, brain and star corals, a
  sea fan, two anemones, a fan worm, and sponges of tubes and of glass (`web/src/rooted`).
  - Each grows from its genes in one of six ways, away from the page: branches that reach for free room (Runions, Lane and Prusinkiewicz, 2007), stems
    with leaves, arms round a mouth, a cushion or tubes folded by a chemical signal (Turing; Gray and Scott), and the skeleton of the living reefs.
  - They sway with the swell, which the graphics card does by itself. Anemones and the fan worm draw in when a swimmer comes near, and swimmers go round
    what is hard. A phone shows one of each.
  - The menagerie has a third button, « On the seabed ». One that is touched, there or among the swimmers, has the same menu as everything else. *Breed*
    shows it beside three young: the one that is touched takes its parent's place. *Family* goes back by one birth, or to the first.
  - What one breeds is kept as the seeds of its births (`/api/seabed`, migration 0030), from which the browser grows it again.
  - The guide has a section on them, with its sources.
  - No young one can be chosen while the next are growing. For a moment one could, and the touch was lost (found by the tests before the push).
  - The seabed no longer ends in a faint line above the horizon.
- **Creatures of the sea** (Harley: « good enough, add it », to the third version of the samples). Thirteen first creatures live under the sea, on all six
  body plans: fish in a shoal, a shark, a ray, a long-necked reptile, a crab, a squid, an octopus, a nautilus, two jellyfish, a feather star, a starfish
  and a worm. They take the place of four older swimmers that no page showed.
  - The menagerie has two places, « On the beach » and « Under the sea » (`web/src/creatures/waters.ts`), and their portraits are taken under water.
    They are bred, dressed and crossed with each other. They can't go to live on the island, have no young with land animals, and Claude doesn't write
    them yet: the menu says so.
  - In water a body keeps its back up and doesn't spin, a jellyfish sinks when it rests, and the seabed is solid (`Life.float`). A body whose joints fold
    over is refused, and one that sways, spins or swings its head counts for less: the first version was judged by distance only, and evolution cheated.
  - Squids, octopuses and nautiluses go by jet, mantle first and arms together, and use each arm by itself when they stop (Harley: « real ones swim with
    their tentacles together », « and they propel with their heads »). The jet and these habits are built in; evolution sets rhythm and strength.
  - Which way a creature goes is now measured from where it faces at each moment, and no longer from where it faced at first. Land animals move as before.
  - The guide has a section on life in the sea, with its sources.
- The home page says how many creatures wait for a skin: 32, and not the nineteen there were before those of the sea. The number is now in one place
  (`web/src/creatures/tally.ts`), for the guide as well, and a test counts them.
- « Go and see one » always leads to one of the family. When much had been lived in a moment, nobody knew yet where they were, and the button did nothing.

### 2026-12-31

- **One menu for everything** (Harley: « make it possible to do all operations any time you click on a creature / image / object in any context », and
  « good, build it » to its mock-up). An image, a creature, a symbiont, a photo, a portrait or a reef that is touched, on any page, brings the same
  menu: Look, Breed, Change, Place, Family, Inside, Share, and Keep or Let go, always in that order (`web/src/menu`).
  - What a sort of object offers is written once, in `web/src/menu/acts.ts`. A screen that leaves one of them out does not compile, and
    `web/tests/menu.spec.ts` opens each sort in every place where it can be touched and compares.
  - What asks for an image or a creature that is kept keeps it first. An animal of the island is bred, changed or portrayed as a copy that joins the
    menagerie; the animal goes on with its life.
  - New: a kept image can be let go, from the garden and the island, and brought back to where it was; two images can be crossed from either of
    them; a photo has a menu; a portrait leads to whoever sat for it (migration 0029, only for portraits taken from now on).
  - What can't come back (a photo, a portrait, a symbiont) is asked about first. The name is a field, wherever the object is one's own to name.
  - On a phone the menu lies at the foot of the screen, four by two, and folds to the name. Over a world, the view moves clear of it, and a stem of
    kelp joins it to the object.
- **Hairy creatures learn to walk as fast as bare ones** (Harley asked why « a pterosaur with hair » « took forever »). Thin hair is now carried along by the
  part it grows from, with no springs and no weight of its own (`web/src/creatures/growth.ts`, `life.ts`). Before, each tuft was simulated and weighed as
  much as a limb: a hairy pterosaur took 85 seconds to learn, and now takes 31 and walks better. The first creatures have no such hair, and walk as before.
- What creatures described in words have learned is remembered (migration 0028), and so is which of them never will walk: opening the page again no longer
  begins their lessons again.
- While they learn, the page tells how far they have come (Harley: « good », to the mock-up): how many walk, how many are still learning, and by name the
  slow one and those that never found their feet, which used to vanish without a word.
- The test that counts the articles of the guide knows of those about body plans.
- **Every creature has a body plan** (Harley: « we also need to implement the notion of body plans », and « your body plan plan is good »). It is the
  layout that a family shares: backbone, jointed, tentacled, bell, star or worm, and what each limb is (`web/src/creatures/plan.ts`).
  - At most births it does not change. Now and then a body gains or loses a segment, and horns, spines or feelers come or go. Rarely, the front legs of an
    animal with a backbone become arms, fins or wings. Before, a line had lost its founder's set of limbs after 3 births; now it takes 13.
  - Two with the same plan are crossed region by region. Of two plans, each young one has one, whole, with the skin, colours and tempo of the other:
    74% of them can walk, against 42% before. Young of one plan walk as often as before.
  - The first creatures grow exactly as they did. A creature's card tells its plan, creatures made from words come with one, and the guide has a section.
  - Life on every island begins again (migration 0027), as animals branch off in another way; the land and the menagerie stay.
- A behaviour that had become a mere amount, such as (min 0.95 0.64), no longer counts as one. When it spread on an island, the server refused it, along
  with whatever was told of beside it.
- **On land, weight sits over the feet** (Harley: « this guy cannot balance, he would fall over on his face »). A sense of balance could hold up a body
  that would fall. The trial of each young one now follows what every foot carries, and refuses those whose middle of weight is outside their feet
  (`Life.toppling`). Two legs are enough when the body balances over them. All the first creatures pass. The guide says so.
- A creature with more single limbs than one can carry no longer makes the page wait for ever: the last ones are left out.
- **One warm pond for images, bodies and minds** (Harley: « design it and then we will build it for the whole shebang », and « yes » to its mock-up on
  31 December). Three sorts of symbionts float in it: patterns, body shapes and behaviours, and each says which it is.
  - A pattern is put in an animal by reading it along one line: its lights and darks become the heights of a crest or the thickness of a back. A body
    shape reshapes what is in an image. A behaviour decides which pattern of an image shows where. Only behaviours go into minds
    (`genome/imogene_genome/living.py`, `web/src/creatures/guests.ts`).
  - « Put it in an animal » shows the animal as it is and with it, and says how well it still walks. Kept, it learns to walk again and is a child of
    the one it was, which is not changed. An animal takes its own behaviours ashore.
  - What at least thirty of the living carry, in two families or more, drops in from the island by itself, once (`web/src/ecosystem/spreading.ts`). It
    brings variety, not better animals: on other islands such behaviours did no better than those that all are born with.
  - « Put it in the pond » is also on a creature's card, for the rules of its body and its behaviours, and beside the mind of an animal one follows.
  - Among the young of a creature, none, a few or many take something in, as among the first images of an evolution.
  - There is room for eighteen of each sort. Above eighteen in all, or nine on a phone, each sort keeps together, and one touches a group to come closer.
  - The database gains a few columns (migration 0026). Life on the islands goes on.
- « How it behaves », on a creature's card, says in plain words what is its own in its mind.

### 2026-12-30

- In this project, tested work may be committed without asking, and a push waits for Harley's go (`CLAUDE.md`).
- **« What is Imogene? » is the first thing on the opening page** (Harley: « for people who just arrive and don't understand what's going on »). It
  leads to the guide's opening page, and goes once one has kept an image.
- **Living reefs** (Harley: « I like the silica objects. How can we connect them to creatures on the island? »). Skeletons of silica, after an
  idea of Pierre Feillet and written afresh (`web/src/silica/`), stand on the island. They live on the dead around them and a little on their
  guests, have young that differ from them, starve, and stay for a long time as ruins (`web/src/ecosystem/reefs.ts`). An animal that fits
  their mesh is nearly safe inside from a hunter that does not.
  - « See a reef » and « See a ruin » lead to them; a card says whom the mesh lets in, what the reef has lived on and where it comes from. The
    history of the island has a strip for them. Only the button of what one is looking at is highlighted.
  - The sea brings another one every 1,500 steps, however many there are. Reefs then lasted on 24 trial islands out of 24, against 18 without.
    Hunters were alive at the end on 21 (22 without), and on 23 of the same islands without any reef: no more than chance would do.
  - No spine grows where it would lie on the ground or run into it: on 17 of 24 it did, and looked like a lump at the foot.
  - On a slope a reef leans with the ground. Upright, 1 place in 9 to 1 in 3 left its lower side in the air, the more the wider the reef.
  - Life on every island begins again with them (migration 0025); the land and the menagerie stay. The guide has a step and a section.
- **A hunter eats what it has caught** (Harley: « The hunter doesn't seem to consume its prey after the hunt »). It stays at its prey, which
  dwindles, for as long as the meal is large; it used to have all of its energy at once and walk off.
- Coming down on the island pauses for less long: the skins of its animals are made away from the page (`web/src/ecosystem/near/hide.ts`), as their
  bodies were already. They are the same, point by point.
- Far back on the timeline of a long life, the island seen from above no longer stays as it was: what was forgotten is lived again from early enough.
- On a phone, the card of an animal has the room it needs, also in the middle of a chase: while it is open, the buttons at the foot make way for it, as
  they did for a reef. Fold the card and they are back.
- The dots that stand for animals on the map no longer get into the small portraits of families on « Life on the island ».
- **A trunk's rule is no longer lost when Claude writes it inside the trunk** instead of beside it: one of six plump cats came without its round
  behind, and nothing said so. A rule that is a sum along the body, such as a sail highest in the middle, now says what a part is like in front, in the
  middle and at the back.
- **Bodies grow from formulas too** (Harley: « design it and then we will build it for the whole shebang »). A row of legs or spines, or a ring of
  arms, can have rules: formulas that say how long, thick, high, leant or curled each one is, from where it sits (`along`, `around`, `odd`). A
  trunk can have one for its outline (`web/src/creatures/rules.ts`). About one young in five is born with a rule; rules change, are passed on
  by either parent and are lost. Of 596 young, 25% of those with a rule walked well enough at once, and 30% of the others.
  - The card of a creature has « How its body grows »: each rule in plain words, where it sits first, and its formula with a word for each of its
    words (`web/src/growing.ts`). Claude may write rules for a creature described in words.
  - Minds and bodies share one language (`web/src/thought.ts`), and the same way to be read (`web/src/Reading.tsx`). Minds evolve exactly as before.
  - The guide has a section about it, with Lewis Wolpert.
  - Chance is now asked for more at each birth, so a kind that branched off on an island before this can have another body than it had. Creatures
    that are kept stay as they are.
- The test that looks for « See a hunt » where nobody hunts no longer depends on a hunt that chance may have put in the island's history.
- **The animals of the island decide with formulas of their own** (Harley: « a boolean type with boolean operators and a set of boolean primitives
  representing what we can detect in the environment »; « [(if (> hunger fatigue) 'eat 'sleep) for example] »). Each has five, one for each
  urge: to eat, hunt, flee, herd and rest (`web/src/ecosystem/mind.ts`). A child gets each urge from one parent or the other, and now and then a
  part of it changes. Life on every island begins again with them (migration 0023); the land and the menagerie stay.
  - A formula listens to ten senses and to what each urge was a moment before. All urges pull at once: minds that chose one thing at a time lost
    every hunter on 45 islands out of 45. `>`, `and`, `or` and `not` give a truth with a degree.
  - Senses can notice change (Harley: « most of the sensing is actually of deltas in time rather than a current state »): `rising` is only
    what grows, and a gene for each sense says how much it gets used to what stays the same. With change alone, hunters starve.
  - Running makes an animal short of breath, and it runs slower until it gets it back. Hunters lasted on 12 trial islands out of 12.
- **« Its mind »**, on the panel of an animal one follows, opens its brain beside it (`web/src/brain.ts`, `web/src/screens/Mind.tsx`): senses
  of the world on one side, of its body below, its urges on the other, all swelling as it lives. A node on the way says what it does, and shows
  the whole rule in plain words, condition first, with a name for the part it stands for (`web/src/telling.ts`). The guide has a step and a
  section about it, with Valentino Braitenberg and Jerome Lettvin. On a phone it is a sheet at the foot of the screen, and the animal
  stands in the middle of what stays in sight above it.
- **Hunters that are missing are explained, and can be brought** (Harley: « there are no hunters left but there is a "See a hunt" button which
  does nothing »). « See a hunt » and « See a birth » show only where there is one to see. Where nobody hunts, « Bring hunters ashore » opens
  the choice of who comes, with the sharpest teeth already set to hunt; hunters still on their way are announced instead, and a family that
  has not landed no longer looks like one that died out. « Put others ashore » is there among the animals too.
- **The history says when a family of grazers turns to hunting** (`turned`, `web/src/ecosystem/chronicle.ts`), once for each. It already
  happened by the drift of the diet gene, and nobody was told.
- **Wounds** (Harley: « Is there any notion of "health" that is impacted by eating (or not), being hunted »). A strike that nearly kills leaves
  a wound. The wounded are slower, limp, and are hunted first; a wound closes sooner when they keep still, and healing burns energy. Pain is an
  eleventh sense, which any formula may come to listen to: nobody is born listening to it. Hunters lasted on 12 trial islands out of 12. Life on
  every island begins again (migration 0024). The guide credits Meritxell Genovart and her colleagues.
- The test of bringing hunters ashore waits for its dialog before it looks for the buttons in it: on GitHub it could look too early.
- **Imogene stays at <https://imogene.athenadecisions.com/>** (Harley: « instead of sticking with the URL I prefer »), at the top of an address
  of its own; it used to pass visitors on to `apps.athenadecisions.com/imogene/`. Links to there, invitations and new passwords included, now
  lead to the same page here. People sign in once more, as a browser keeps each address apart.
  - The address is written once, in `web/address`: for the build, the links that `./imogene.sh` prints and the small signature on images.
  - On the server, once, right after the deploy: `./imogene.sh nginx prod`. It changes the file of this address only, and keeps certbot's part.

### 2026-12-29

- **The warm pond** (Harley: « a sea of named subformulas, reusable, that can be picked up like symbiotic bacteria in cells »). Parts of formulas
  that did well wait there until another image takes them in. It has its own page, between the genes and the playground (`web/src/screens/Pond.tsx`,
  `web/src/pond.ts`, `server/app/pond.py`, `genome/imogene_genome/pond.py`, migration 0022).
  - Most get in by themselves (Harley: « shouldn't we sometimes put in bits of formulae that seem to be popular or interesting automatically? »).
    The server finds the parts that are in three images one chose, or more, from two evolutions at least, and those of the images one kept. The
    browser draws each alone and lets in the best one or two: they must be neither dull nor like another. An empty pond takes six. It holds 18;
    then the one that lives in the fewest images sinks. What one puts in by hand, from the playground, stays until one takes it out.
  - Two parts are of one kind when only their constants differ (`outline`). A symbiont shows the images it lives in and what it was before.
  - It gets out into a kept image, which is seen first and is an image of its own, or into some of the images of a new evolution: none, a few (12%)
    or many (35%). An evolution grown from a photo meets nothing, or the photo would be lost.
  - Breeding never cuts what came from the pond: it goes from parent to child whole, and when a constant changes, it changes in every place of
    the image that has it. With an empty pond, breeding gives exactly what it gave before.
  - The name comes from a letter of Charles Darwin, which is one touch away. The guide has a step for the pond, and a section with Lynn Margulis and
    John Koza under « Ideas behind it ».
- **Formulas can choose, repeat and name** (Harley: « would it make sense to have control structures in the formula language? »). Chance and
  breeding use the new words too.
  - `if` chooses between two numbers, places or colours, by a truth, a new type with a degree from 0 to 1. `>` and `passes` compare, with a
    narrow border or one as wide as one likes; `and`, `or` and `not` are the smaller, the larger and the rest, after Lotfi Zadeh.
  - `repeat` makes a move again and again, each time from where the last one ended, `echoes` adds up a value at each step, fainter and fainter, and
    `start` is where it all began. The steps are a setting: chance moves seldom settle, so nothing waits for them to.
  - `with` names a value `it`, to be used in several places, and mutated in all of them at once.
  - `square` and `escape` draw Julia's and Mandelbrot's sets. By chance they are mostly flat, so `escape` is only ever written by hand.
- What an expression costs is now what there is to work out: a repeated move counts at each step, and the same thing at the same place counts once
  (`cost` in `language.py`). Breeding never makes a move again that leads nowhere, nor names what is not used (`idle`).
- Each new word has its card, its page in the gene library, its words in English and French, and Claude is told of it. The guide explains them
  under « Ideas behind it ».
- **A formula tells what each of its words does** (Harley: « hovering over a node name for a bit would provide a pop-up description of what the node
  does »; « it should also work for colors and vectors and scalars »). Resting on a word, touching it or coming to it with the arrow keys opens a card:
  what goes in, what comes out, and a sentence. A colour or a vector shows its colour, its shares of red, green and blue and the nearest name; a number
  shows what the smallest and largest values would give, and a seed what others would. Clicking a gene opens it in the gene library
  (`web/src/Explained.tsx`, `meaning` in `draft.ts`, `standing` and `treeOf` in `formula.ts`). It works wherever a formula is read: close to an
  image, in the gene library, on the island's cards and in the guide.
- **One button goes back the way one came, on every page** (Harley: « a smart return ability to retrace the current navigation history »). It shows
  where it leads, with its picture, and walks the same way as the browser's own (`web/src/trail.tsx`). It replaces « Step back », « Back to the
  flower », « Back to the pool » and the others. A page opened by its address alone leads to the one above it (`above` in `place.ts`).
- **A page is found again as one left it**: the images chosen, the formula open, the place one had scrolled to, and the same first images. The
  address of an evolution names its generation, and the family tree has an address too.
- Fixed: after breeding, the browser's back button did nothing the first time, and could then show one generation for another.
- Fixed: an image written by hand, opened by its address, led to an evolution that does not exist. It leads to the garden (`grows`, in an image's family).

### 2026-12-28

- **What survives on the island comes back to the garden** (Harley): touching a family opens a card with what its skin has become, why, and a
  ribbon of all its skins since it came ashore. « Bring this pattern home » keeps that image under a name of its own, on a page that says
  where it has been (`screens/Return.tsx`, `homecoming`, migration 0021). There it has young, alone or with an image that was kept, and the one
  that is chosen goes ashore on the same creature. A family is therefore met with « Go and see one », and no longer by touching it once.
- The opening page says when a family's skin has changed, and draws the way back from Life to Images once a pattern has come home.
- Each creature that came ashore keeps on the island the skin that it wore then, whatever it is dressed in since.
- Fixed: families that came ashore after others had rejoined theirs could be given the number of one that was there.
- The test that an animal shows its own pattern no longer asks for two drawings to be the same to the last dot, which some graphics cards do not give.
- **A name never comes into the field under one's hands** (`screens/taking.tsx`): whoever was in the empty name of an image before it had been
  proposed, or read from the garden, had it mixed with what they wrote (« EmbersTabby »). It now waits until they leave the field. This
  is what made a test of the menagerie fail on GitHub on 2026-12-27.
- **A grown pattern no longer changes as it starts to move** (`drawing/living.ts`): its first tissue grows by its law alone, as in the still image.
  It was tended before each step, which rounded it once more, and growth made that show. The drawing tests of moving images now pass on a MacBook Air too.

### 2026-12-27

- **Creatures come of words** (Harley, 2026-12-27: « I would like to be able to generate new creatures from words like with images »). « Describe a
  creature », in the menagerie, has Claude write the genes, a skin, a name and a line for six (`server/app/described.py`, migration 0020). Each name
  shows as soon as it is written. « Change it in words », on any creature, gives six of its relatives, in its own skin unless the words ask for another.
  Each person has ten of these requests a day, apart from the thirty for images. Those written before are read again from their address without asking Claude.
- **A body that was only described learns to walk** (`creatures/learn.ts`): it tries the ways the first creatures walk, forwards and turned round, then
  its movement and its stance evolve in 160 trials at most, fewer when it stops getting better. One that never walks is left out. The same words lead to the same creatures.
- What Claude is told of creatures is made from the tables of their genes, by `web/tools/creatures/tell.mjs`; a test says when it has to be made again.
- « Where it comes from » shows as soon as one of the young is kept, and not only once it is seen again in the menagerie.
- **The animals of an island have patterned coats** (Harley): two more genes say how coarse and how strong the pattern of a coat is, and the
  ground has a pattern of its own (`ecosystem/ground.ts`, `woven`). A hunter sees later an animal whose coat is like the ground in shade
  and in pattern, sees it a little sooner when it moves, and among several goes for the one that stands out. Each animal is drawn with its
  own shade, coarseness and strength (`near/coats.ts`, `near/herd.ts`).
- **A new kind wears a new image**: when a family branches off, eight young of its image are bred and it wears the nearest to its genes. The
  choice is remembered (`coat`, `/api/life/coats`), and an animal brought home brings its image, which can be bred like any other. A family
  that wears a photo as it is keeps it.
- **The body of a new kind suits its genes**: among those conceived, the first to be tried has the legs, pace, eyes and teeth that go with them.
- Life begins again on every island, since its animals had fewer genes (migration 0019). Islands and menageries stay.
- The guide says how coats evolve, after Alan Bond and Alan Kamil, and Joanna Hall and her colleagues.
- **Creatures have names one can read** (Harley): young are called after what one sees in them, in the colour of their skin, such as « Amber
  long-neck » or « Jade whiptail », instead of « Strider 3.2.5 » (`creatures/calling.ts`). Those born together are called after different things. An
  animal brought back from the living island is named in the same way. « Rename it » proposes other names that suit a creature, or takes any.
- **Portraits of creatures, alone or with their family** (Harley, 2026-12-26). « Take its portrait », on a creature, seats it on stone steps in a
  frame made of its own skin. « Family portrait », on the page of its origins, seats up to four grandparents above the parents and up to six
  young in front (`creatures/family.ts`, `sitters`); a creature without young sits among its brothers and sisters. Each can also be seen
  alone, and in other poses.
- **The album is there**, the last part of the way: « Take a snapshot » sends a portrait to it, where it is opened, downloaded, shared or removed.
  Portraits are kept on the server as they were taken, private to their owner, with the photos in backups, and go with the account
  (`app/album.py`, migration 0018). « Coming next » is gone, since nothing is.
- Two materials of an island that differ can no longer be drawn with each other's shader (`world/looks.ts`, `hazy`): gold and coral came out black.
- **Ten more creatures, with a spine** (Harley): a deer, a long-neck, a great hunter, a tortoise, a frog, a lizard, a mammoth, a running bird,
  a prowler, and a snake that slithers. They stand beside the nine that were there, so that not all look like animals of the Cambrian seas.
- **Legs carry their creature** (Harley): they have firm bones, and bend only at the hip and at the knees, instead of all along. Everyone
  learned to walk again, and evolution now rewards feet that stay where they are put, a level back and a still head, not only speed
  (`trial.ts`, `tools/creatures/raise.mjs`). Knees and feet can be seen.
- **Creatures look drawn** (Harley, 2026-12-27), and no longer like modelling clay: light falls on them in three flat tones, with light pen lines in
  the shade, and nothing on them shines (`creatures/drawn.ts`). Their eyes are smaller and have no whites: an amber eye with an upright slit, a
  green one with a level bar, or a dark bead in a thin ring. The pupil is a gene. The form of a skin no longer covers the eyes.
- A snake's scales slide along its belly and catch across it, which is how it moves forwards by winding.
- **Creatures have a mouth** (Harley), which their young inherit: flat teeth for those that graze, points for those that hunt. They open it now and then.
- Those with a spine have a sense of balance, a gene that keeps their back up and cannot push them along.
- Creatures kept before are given the new genes by a migration (0017). One of the first creatures always has the body it has today.
- The pictures of the guide show the creatures as they are now.
- The test of how often a skin is inherited asks chance alone, without teaching each child to walk: it had become too slow for GitHub's machines.
- The animals of a living island have the same legs, mouths, eyes and drawn look, and a new kind may have another pupil or mouth than its ancestor.
- **Imogene opens on the way from an image to a living island** (Harley): images, creatures, the island, then life and the album, on one
  stem that grows with what the person has made. Each part shows their latest: the last image kept, the creature that wears one, their
  island from the air. One button holds out the next step, with the image just kept. The album is marked « Coming next » and
  leads nowhere until it is there.
- **The way is the menu**, at the top of every page and at the foot of a phone. Evolutions, kept images, genes and the playground are side by
  side under Images, with « New evolution »; the menagerie is « Creatures ». The first images have an address of their own (`/new`).
- **« What could it become? »**: an image that is kept is shown at once on two creatures and as the form of the island; a touch does it.
- « Sign out » is beside the name, in the garden. From ashore, the way back says where
  it leads: « See it from the air ».
- How far someone has come is read from what they made (`GET /api/journey`); nothing is stored about it. Portraits of creatures are taken
  once for the whole visit, by one module (`creatures/faces.ts`), which the family tree uses too.
- **Life is a step of the way**, on the page where Imogene opens and in the menu, after the island. Once someone has a creature and an
  island of their own, « Bring your island to life » is what comes next. Another island is never held out to someone whose own is
  alive, since it would end the life there.

### 2026-12-26

- **Life on the island** (Harley): up to eight creatures of the menagerie go to live on one's own island, from the island or from a
  creature's card. One says who grazes and who hunts, and more can be put ashore later. Their descendants graze, hunt, flee, keep
  together, breed and change into new kinds, each with a body bred from its ancestor's. Nothing holds their numbers up: matter
  goes round between soil, plants and animals, and that is all.
- **One comes down among them at any moment of their history**, by touching the island or with « See a hunt » and « See a birth »,
  follows an animal, its young, its prey or its hunter, goes back to its birth, and slows time. Any animal unlike its ancestor
  can be kept in the menagerie, with the line it comes from.
- The history is kept with the account (migration 0016) and goes on from where it was left, only while someone watches. When life
  went on differently on another screen, the page shows it as it stands. « Reshape my island » says that the life there ends
  with the land.
- The guide has the three steps of it, and « Ideas behind it » credits each idea that the life of the island rests on (Harley),
  with what to read. The title of John Koza's book there was a link to nowhere.
- **Images made from photos are easy to wear** (Harley), by creatures and by the things of the island. A kept image has « Dress a creature
  in it », beside « Put it on the island », and wherever one chooses what a creature or a thing wears there is « Make one from a photo »,
  even before anything is kept.
- **Photos can be worn as they are** (Harley), by creatures and by the things of the island: « Your photos » stands beside the images there,
  with a button to add one. Imogene places none by itself, and a photo that is removed is no longer worn on the island. The guide says how.
- Leaving the menagerie while a creature is being dressed no longer causes an error.
- **The guide tells the whole story** (Harley), in English and French: everything here evolves, and the person steers it. « What it is »
  opens on the creatures' beach, then follows one image: bred from its two parents, worn by a creature, inherited by some of its
  young, and giving an island its form. The living island is there as what comes next. The pictures were taken in Imogene
  (mock-up: `docs/mockups/story.html`).
- The guide says where the menagerie is (Harley).
- **One view of an evolution** (Harley): the images rest together like seeds in a flower head. Touching one makes it the heart of a
  flower, whole, with the others as its petals; touching a petal swaps the two, dragging turns the flower, and the arrow keys go
  to a neighbour. The heart is chosen by touching it. It replaces the close-up, which was another screen with another order.
- **The heart grows as large as the screen** (Harley), from a button on it, with its name, *Keep it*, *Download* and *Share* below;
  *Download* and *Share* ask for the format, and the image takes that shape first. A swipe or an arrow goes to the next image. The
  page of a kept image has the same controls.
- An image's parents are beside it, and lead to the generation they grew in; what was chosen in a generation is remembered on return.
- Images swell very slightly under the mouse (Harley), also in the garden and the wardrobes; not where the device wants less motion.
- **The language is clear** (Harley): the menu shows EN and FR, the one that is spoken filled in, where « Français » alone could be read
  as the language of the page.
- « How to use it » has three parts, images, creatures and the island, with a way to go straight to each.
- « Ideas behind it » opens with « What is evolution? » (Harley); what Imogene makes of it follows.

### 2026-12-25

- **Each person has an island of their own** (Harley), from their first visit: nine kinds of land, eight climates, its own trees, landmark
  and first images. The island everyone shared is gone. What someone put on it stays.
- **« Reshape my island »** (Harley), from the air: another land by chance, or in the form of an image that was kept, also from the page
  of that image. The new land is seen before it replaces the old one (migration 0015). Only the images that the person placed
  themselves stay on it; what they keep from then on grows there as before. An image made from a private photo shapes the
  land through the sample picture, so that nothing of the photo is in it.
- The creatures live on the beach of the person's own island, wearing what it wears.
- What a screen fetched for an earlier opening can no longer undo a choice made since, on the island or in the menagerie.
- **The menagerie is in the garden** (Harley), for anyone with an account, in English and French: soft creatures that walk on the
  beach of the island by their own muscles, nine to begin with, six of them after real prehistoric animals. One follows a
  creature, sees six of its young, crosses it with another and keeps those one likes, up to twelve kinds there at once. How
  they move was evolved, and is tried again for every young one. They are saved with their parents (migration 0014); young
  that are not kept yet are found again from their address.
- **Creatures are dressed from the garden** (Harley): any image the person kept, made from a photo or not, then Imogene's
  own 26. Their young inherit it. What a creature wears stays its own when the image leaves the garden.
- **Where a creature comes from** (Harley): its family as a tree with a portrait of each one, taken on the beach, from the first
  ancestors to the youngest. Choosing one lights up all it descends from. A creature can be let go; one that others descend
  from stays in the tree, and can be brought back from there, as can the last one let go and the first creatures.
- "Your data" and "Delete my account" count the creatures.
- The drawing tests have browsers of their own, apart from those of the island and the creatures: Chrome rounds differently
  in the shaders it saved from another page.

### 2026-12-24

- **« Keep » has a way back** (Harley) that says where it leads: the evolution, with the same image open, the garden or the
  playground. Opened from its address alone, it leads to the evolution the image grew in.
- **The island is in the menu** of every page (Harley).
- In the close-up, an arrow key pressed while an image springs back from a drag no longer goes one image too far. This
  also made a test fail now and then on GitHub.
- **A shared image carries Imogene's address**, small, in its lower right corner (Harley). A switch on « Keep » turns it off,
  and the device remembers that. An image made from a photo is never signed, nor is a download.
- **An image about to be kept has a name already** (Harley), in English or French, which one keeps, changes or clears. The
  page makes one at once from the genes and the colour seen most, such as « Golden shell »; Claude then looks at the
  image for what it evokes, and its name takes the place of the first unless the person has touched it. Nothing waits
  for Claude. An image made from a photo is never shown to it for this. Each image is named once in each language;
  naming has a limit of its own (`NAMES_A_DAY`, 100) within that for everyone together. "Your data" says so.
- **An image can be shared** (Harley), from close up and from « Keep », through the device's own sheet: messages, social
  networks, and on an iPhone the photo gallery, where « Save or share » takes the place of « Download ». The image is
  drawn ahead on a touch screen, since a browser opens the sheet only just after a touch; if it was not ready, the button
  asks for one more. An image made from a photo says that it shows it first. A browser that cannot share has « Download ».
- **Taking an image away is clearer** (Harley): « Choose a format » shows its choices as such, and « Download » is a button. A
  filter, which is always as large as its photo, has nothing to choose, and no longer shows a lone orange shape.
- **Touching the opened image chooses it**, and touching it again takes that back (Harley); so do Enter and Space. The
  button that said « Chosen. Undo » says « Unchoose ».
- In the playground, « Take it away » did nothing when pressed before the server had read the last change: it now waits. A
  button that asks « sure? » no longer moves the others under the finger, which could lose what was pressed beside it.
- **The island is turned in the hand, seen from the air** (Harley): dragging turns and tilts it, scrolling or two fingers come
  closer to what is pointed at, down among the plants, and the arrows do the same. It turns by itself until someone takes
  hold of it, then stays as they leave it. Before, a hand showed there and could do nothing.
- **On a phone, one walks with a stick that can be seen** (Harley), and dragging anywhere else looks around: both are shown
  by gestures until someone has walked a little. Then they are told that things can be touched.
- **Anything on the island can be changed from the first visit** (Harley): it can wear any of Imogene's own 17 images, which
  now have names, beside those the person kept (migration 0013). Before, someone who had kept nothing was offered nothing.
- **The island is in the garden**, for anyone with an account, in English and French. It turns slowly, seen from above, and
  one goes ashore to walk on it. What is kept grows there by itself: Imogene proposes what each image becomes, by how fine
  its detail is and whether it is a tissue. Touching a thing shows its image and the others it could wear; « Put it on the
  island », on a kept image, shows the places it suits. Choices are saved on the account as they are made (table `worn`,
  migration 0012). Places that no image suits wear Imogene's own, as the whole island does before anything is kept.
- **An evolution is still or moving** (Harley). « Moving images » is chosen when it begins and can be changed at any time in
  the pool; still is the default, and every existing evolution stays still. Where images move, the one pointed at moves,
  then comes back to rest; the opened image moves until it is held still. Where the device asks for less motion, nothing
  moves until asked. Living tissue goes on growing as it moves.
- **Motion is a part of the formula, and is inherited**: `(motion (wander 0.66 0.37))`, after the three others or in the
  free form. A child takes after one of its parents, a little changed, and « Keep the motion » passes it on exactly. It
  never changes which images are bred. An image without one always moves in the same way, so an evolution can be switched
  without rewriting anything, and a motion bred before is still there when it is switched back. What the three rhythms
  mean is in `genes.json`, for any other program that would draw these expressions. New column `evolution.moving`
  (migration 0010).
- The mock-up of motion, agreed by Harley: `docs/mockups/motion.html`.
- **The gene library** ("Genes"): every gene with a live image, by family, in English and French. An open gene has its
  settings as sliders, its formula, and a way into the playground.
- **The playground**: one image with its formula and its tree, whose every part is an image. Changing one changes the
  others: sliders, a colour chosen by eye, another gene instead of a part or around it (only those that fit are offered,
  each shown as the image it would give), or the text itself, where a mistake is marked and the nearest name proposed.
  Every change is saved on the server as it is made, also while the formula cannot be read, and can be undone, up to a
  hundred steps back. One breeds from it or keeps it, and the close-up of any image opens there; the family tree
  remembers where it came from. New table `draft` (migration 0009).
- **Formulas are laid out as they are typed or pasted**, in the playground and in a new evolution.
- **A public beta** (Harley): the next 20 people open an account without an invitation; then Imogene is by invitation
  again. Invitations take no place. The People screen shows the places left, adds ten, or ends it. A field nobody sees
  and a limit for each place on the network keep programs out (`X-Real-IP`: run `./imogene.sh nginx prod` once more).
- **A lost password**: the People screen, or `./imogene.sh password`, makes a link that works once, for a day. The new
  password signs the person out everywhere else. The address to write to is
  contact@athenadecisions.com (Harley), or `CONTACT` in `.env`.
- **People can delete their own account**, with everything they made. A page, "Your data", says what is kept, who sees it
  and what goes to Claude, with a short note where an account is opened.
- **Production backs itself up every day** (`scripts/backup.sh`), from the first deploy on. A backup is erased after 30
  days, and only once a newer one is whole: when backups fail, none is erased. A photo is stored once for all of them.
- **Claude has a daily limit for everyone together**: `CLAUDE_A_DAY`, 5 dollars, beside the limits for each person.
- The letters come from Imogene itself, no longer from Google. Migration 0011.
- **A password needs 8 characters**, no longer 10 (Harley).
- **GitHub draws no images any more** (Harley): its machines have no graphics card, the browser tests took half an hour
  there and failed for lack of time. It now tests the screens with plain tiles in place of images. The tests that draw,
  and the whole path in a browser with real images, run on the Mac's graphics card before each push, on exactly the
  version being pushed, and stop the push if one fails (`scripts/gate.sh`, turned on by `./imogene.sh start` or `setup`).
- **The drawing tests no longer fail at random**: Chrome rounds a little differently in the shaders it saved from an
  earlier page, which moved a few dots in photos bent by `julia`. Whole images are now compared by small blocks.
- **Photos are treated as a photographer would**: sixteen new genes (`exposure`, `contrast`, `saturate`, `warmth`, `fade`,
  `mono`, `splittone`, `duotone`, `solarize`, `posterize`, `vignette`, `grain`, `sharpen`, `clarity`, `glow`, `focus`).
  Four first images in five are now the photo with such effects and nothing laid over it; in a quarter of those a pattern
  says where an effect applies, without being seen. A change that nobody would see, in a form that neither the light nor
  the colours look at, is no longer made, and the photo must be in a part that shows.
- **"Ideas behind it" explains the principles of evolution**, in nature and in Imogene: variation, reproduction with
  changes, fitness, and a target that moves as evolution goes on. It names John Koza's work on genetic programming.
- A live mock-up of the gene library and the playground, agreed by Harley: `docs/mockups/genes.html`.
- **New genes from nature**, after the literature on natural patterns: `seeds`, seed heads that open into the scales of a
  cone or the petals of a dahlia; `chevrons` and `tents`, the zigzags of volutes and the triangles of cone shells; and
  `stripes`, coats that flow around a value or a photo. First images, breeding and "Words" all use them.
- **A first island grown from images**, to walk around in the browser (`web/world.html`, a sketch outside the application):
  17 images are its ground, sea, sky, trees, corals and shells. An image's form becomes relief and its colour the colour,
  under the island's own sun; the sea and one canopy move. Clicking an object shows its image and formula. Drawn with
  three.js, a new development dependency. Its design and the steps that follow are in `docs/imogene-world.md`.

### 2026-12-23

- **A garden of one's own**: open an account or sign in beside the image being kept, which is then kept without asking
  again. The garden shows each evolution as a plant, one image for each generation and the latest in flower; its name
  is edited in place, and any generation opens from there. Kept images and one's photos are beside it; a photo can be
  removed for good.
- **Images set aside** can be seen with the reason, and put back in the pool, which may now hold more than twelve. Each
  check can be switched off for an evolution, from its next generation on.
- **New photo filters**: a photo can be painted with brush strokes or drawn with a pen, both following its contours, and
  growing tissue and diffusion patterns can follow its light and dark. All of them breed like any other gene.
- **Two photos in one image**: add a second photo beside the first. One gives the shape and the other the colours, or both
  are seen, one through the other.
- **By invitation**: production admits only people who open an invitation, each of which lets one person in and moves
  with them into the account they open. Anyone else finds one page that says so, where they can sign in. A link's
  code leaves the address once it is opened.
- **People**: an admin makes invitation links, sees who came, and suspends, lets back in or removes anyone. Removing
  deletes everything the person made, their photos included, and their link with it. The admin sees names and
  addresses, never an image or a photo. `./imogene.sh invite` makes the first link and `./imogene.sh admin` the first
  admin; both take `dev` or `prod`. Migrations 0004 and 0005.
- **`./imogene.sh nginx prod`** adds Imogene to the site's nginx file on the server, which other applications share: it
  shows the change, keeps the old file, and puts it back if nginx refuses the new one. `imogene.athenadecisions.com` leads to the same place. The README says how to go online.
- **What I look for**: say it in your own words, in English or French, and Imogene shows what it understood, to be
  preferred, always wanted or removed. It sorts every generation from the next one on; one of the twelve is still chosen
  for being different. Calm or lively, few or many colours, dark or light, symmetrical or not are measured in the
  browser at no cost; Claude marks the rest on small pictures of the candidates, those made from a photo only once the
  person agrees. What was set aside for it is shown with the reason, as for the checks. When Claude can't look, the
  images are sorted without it, and Imogene says so. `EYE_MODEL` and `LOOKS_A_DAY` (200 generations for each person)
  set it. Migration 0008.
- **Images set aside** are seen whole on a high-density screen, where only a corner of each showed.
- **The guide on an iPhone**: its pages no longer grow without end in Safari, which froze them.
- **GitHub's tests**: taking away a second photo has a test of its own, which waits for the drawing to end; it ran out of
  time where there is no graphics card.
- **Words**: describe what you would like to see, « bronze coral at dusk », and Claude writes ten formulas for it,
  whose children complete the first images. When breeding, « What should change? » takes « more blue, calmer ». Other images grow from the same words without asking again. Each person may ask
  thirty times a day. It needs `ANTHROPIC_API_KEY` in `.env`; without one, « Words » is not offered. The tests use a stand-in
  for Claude and call nobody.
- **What Imogene is, how to use it, and the ideas behind it**: three pages behind « Guide », in English and French, with images
  drawn live. The first opens with a real family and lets a gene be changed. The second goes from beginning to garden in
  six steps. The third is about genotype and phenotype, genetic programming beside other genetic algorithms and language
  models, Lisp, and the patterns that nature grows, from D'Arcy Thompson and Turing on, with what to read; it ends with the
  history: Karl Sims, with thanks, the Connection Machine, and the Imogene of 1995. People without an invitation can read the first and the third.
- **A photo stays recognisable**: an image grown from a photo that no longer shows it is set aside as « Photo lost », a check
  that can be switched off like the others. It looks for the photo's most telling pieces in each image. Twice as many
  candidates are grown from a photo, to make up for those that lose it.
- **Other images when none pleases**: « Throw again » works from a photo or a kept image too, and « Other images » in the pool
  grows another set from the same parents. The set that did not please stays in the family tree.
- **People's names**: asked for with the account, shown as « Welcome back Ada » in the garden and to the admin, and changed
  there. An account opened before takes the name its invitation gave. Migration 0006.
- **Credit for the original corrected**: Imogene was Harley's own project, its genes and core structures included. Who wrote the
  byte-code compiler and machine is being confirmed.
- **An eye in the password field**, when opening a garden or signing in: it opens to show what is typed.
- **Two servers in the browser tests**: one open to everyone, one closed to whoever was not invited.
- **`./imogene.sh` takes `dev` or `prod`**, as in the sibling projects, with `deploy prod` and `rollback prod`, and
  `docker-compose.server.yml` for apps.athenadecisions.com/imogene. A backup holds the photos too. GitHub builds and
  checks the production version at every push. Nothing is online yet.
- **Fixed**: coming back to a screen that had been replaced by another could leave it empty.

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
- **The byte-code files**, with the genes and core structures that go with them (1994 and 1998), added to `original/`, unchanged.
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
- **Spirals vary**: a shell has up to six arms, turning either way, or none and is made of rings; two new genes, `shift`
  and `scatter`, move a centre away from the middle or make many of them. Saved formulas are converted. Growing tissue
  comes up more often in first images, about one in four before a large shape is added.
- **No more streaks** in smooth areas: Chrome's saved shaders lost precision for some seeds of noise.
- **Browser tests on GitHub** draw fewer pixels, as its machines have no graphics card.
- **Browser tests on GitHub** grow tissue in fewer steps: each step is slow without a graphics card.
- **On a phone**, the earlier generations grow in a strip above the pool, so that one can go back there too.
- **Diffusion patterns**: two genes beside `growth`. `diffusion` leads from spots through labyrinths to holes, and another
  value can shift it from place to place; `reef` grows branches that spread and divide from a few points, like coral.
  An image still holds one growing pattern at most.
- **A close-up stays closed**: on a slow machine, one closed just as its size changed could open again by itself.
