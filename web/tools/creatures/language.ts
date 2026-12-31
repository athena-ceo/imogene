// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What Claude is told, so that it can write creatures for a description. Ranges come from the genes
// themselves. tell.mjs gives it to the server, which says how {many}.
import { FIRST } from '../../src/creatures/founders';
import { type Creature, NUMBERS, PLACES, type Place, type Trait } from '../../src/creatures/genes';
import { LIMBS, type Plan, PLANS } from '../../src/creatures/plan';
import { USUAL, short } from '../../src/creatures/spoken';
import { SKINS } from '../../src/creatures/wardrobe';
import { DECIDES, type Decides, GROWN, SEATS } from '../../src/creatures/rules';
import { COLOUR_NAMES, GENES, isSetting } from '../../src/drawing/catalogue';

/** Every gene of a part and of its place has its line here, or this doesn't compile. */
const ABOUT: Record<Trait | Place, string> = {
  length: 'from its start to its end; a trunk is 1 to 3.2, a leg 0.7 to 1.7', radius: 'its half thickness at the start', taper: 'how thick its end is, against its start', bulge: 'how much thicker, or thinner, its middle is',
  flat: 'its height against its width: a fin, an ear or a petal is 0.25, a sail 1.8', ribs: 'how many rings go round it', ribbing: 'how deep these are', curl: 'how far it bends up from start to end, in radians; negative bends down; 11 winds a shell',
  veer: 'the same, sideways', joints: 'knees: 2 for the leg of a mammal, 1 for a heavy one', bend: 'how far at the first knee, in radians: 0.25 for a fore leg, -0.5 for a hind one',
  sway: 'muscle: how far it swings along the ground', lift: 'muscle: how far it swings up', squeeze: 'muscle: how much it swells', reach: 'muscle: how much it lengthens', waves: 'waves that travel along it', turn: 'when in the rhythm it begins', apart: 'the time between its sway and its lift',
  from: 'where along its parent the first row grows: 0 is the front, 1 the end', to: 'and the last', rows: 'how many rows', around: '2 for a pair, left and right; 1 for a single one; 3 to 10 for a ring', out: 'how high on the side it grows: 1.571 on top, 0 at the side, -1.2 underneath', lean: 'negative towards the front, positive towards the back',
  shrink: 'the size of the last row against the first', follow: 'the time between one row and the next', against: 'the time between left and right: 3.14 for legs that take turns',
};
const DECIDED: Record<Decides, string> = { length: 'how long it is', thick: 'how thick it is', raise: 'how high on the side it grows: 2 is 63° higher, 0 is 63° lower', lean: '2 is 52° further back, 0 is 52° further forward', curl: 'how far it bends' };
const SITS: Record<(typeof SEATS)[number], string> = { along: 'from 0 for the front row to 1 for the last', around: 'from 0 to 1 round a ring', odd: '1 for every second one, 0 for the others' };
const LAID: Record<Plan, string> = {
  backbone: 'a neck and a head, or a tail, and at most two pairs of legs, wings, fins or arms, as a mammal, a bird or a snake', jointed: 'many segments with a pair of legs on each, as an insect or a crab', tentacled: 'soft, with arms around the mouth or a shell on its back, as a snail',
  bell: 'a ring around an upright axis', star: 'five arms alike around a mouth', worm: 'many segments alike, with paddles or nothing',
};
const table = (rows: Partial<Record<Trait | Place, readonly [number, number, number]>>): string => Object.entries(rows).map(([n, [low, high]]) => `- ${n}, ${low} to ${high}, ${USUAL[n]} if left out: ${ABOUT[n as Trait | Place]}`).join('\n');
const SLOW = ['diffusion', 'stripes', 'reef', 'growth'];
const gene = (name: string): string => {
  const { takes, gives, about } = GENES[name]!;
  return `(${[name, ...takes.map((t) => (isSetting(t) ? `<${t.whole ? 'whole ' : ''}${t.min} to ${t.max}>` : t))].join(' ')}) -> ${gives}: ${about}`;
};
// a skin is small and written by the half dozen: names, and counting steps, would only make mistakes likelier
const SPARED = ['with', 'escape'];
const usable = Object.keys(GENES).filter((n) => !SPARED.includes(n) && !GENES[n]!.within && (SLOW.includes(n) || n === 'tone' || (!n.startsWith('photo') && GENES[n]!.gives !== 'picture' && !GENES[n]!.takes.includes('picture'))));
const example = (about: string, plan: string, skin: number): string => {
  const { skin: _, poise: __, afloat: ___, ...rest } = FIRST[plan]!;
  return `${about}\n${JSON.stringify({ ...short(rest satisfies Partial<Creature>), skin: SKINS[skin]!.formula })}`;
};

export const LANGUAGE = `You write creatures for Imogene, where people breed imaginary animals that walk on the beach of an island. A person describes a creature. Write {many} that suggest it: its build, its bearing, its temper and its skin.

A creature is a tree of parts. Every part is a soft tube, and limbs grow on it: legs, a neck, a head, horns, ears, a tail, spines, a shell. The trunk is the first part, lying from front to back.

What every part has:
${table(NUMBERS)}
- eye, true for an eyeball: radius 0.06 to 0.13, length 0.09 to 0.15, or up to 0.65 for one on a stalk
- hard, true for horn, shell or bone, which has no muscle
- limbs, a list of what grows on it

A limb is also written with where it grows on its parent:
${table(PLACES)}
- kind: what it is, one of ${LIMBS.join(', ')}. A horn is a spine, an ear or an elephant's trunk a feeler, and an arm holds or gathers and does not carry
- part: the part itself
- rules, only where there are several rows or a ring, and only when they are not all alike. Each says what one of them is like, against its other genes, where 1 is no change:
${(Object.keys(DECIDES) as Decides[]).map((d) => `  - ${d}, ${DECIDES[d][0]} to ${DECIDES[d][1]}: ${DECIDED[d]}`).join('\n')}
  A rule is a formula in JSON lists, the name of the function first: ${Object.entries(GROWN).map(([n, { takes, gives }]) => `${n} takes ${takes.join(', ')} and gives ${gives === 'truth' ? 'a truth' : 'an amount'}`).join('; ')}. wave goes from 0 to 1 and back for every whole number. It listens to ${SEATS.map((s) => `"${s}", ${SITS[s]}`).join('; ')}.
  Front legs raised like the arms of a mantis: "rules": {"raise": ["if", [">", "along", 0.2], 1, 2.2]}. Spines longest in the middle, as a sail: "rules": {"length": ["add", 0.7, ["mul", 0.9, ["wave", "along"]]]}.

And the whole creature has:
- plan, the layout that its young will keep:
${PLANS.map((p) => `  - ${p}: ${LAID[p]}`).join('\n')}
- mouth: wide 0 to 1, how far back it goes; round 0 to 1, a slit or a ring; bite 0 to 1, from the flat teeth of a grazer to the points of a hunter
- pace 0.25 to 1.5, its beats a second; snap 0 to 1, how sudden each is
- balance: 0.7 for one with a neck, a head and firm legs, 0 for one that crawls on many legs or on its belly
- outline, only for a trunk that needs it: a rule for how thick it is at a place along it, 0.35 to 1.9 times its other genes, such as two humps: ["add", 0.65, ["mul", 0.8, ["wave", ["mul", "along", 2]]]]
- grain 0.35 to 3: how small the pattern is on its skin
- pupil: 0 a slit, 1 a bar, 2 a bead
- skin: an image, as a formula

What makes a good one:
- Its silhouette alone says what it is. Exaggerate one thing.
- A head sits on a neck: the neck grows from 0.04 with around 1, out 1.571 and a lean of -0.4 to -1, and the head grows from 1 on the neck, around 1, out -1.571, with a lean that brings it level again. Eyes are limbs of the head.
- Legs reach the ground, and hold the body above it: they grow low, out -1.2 to 0.1, all of them about as long. Give them sway 0.7, lift 0.5 and against 3.14. Four legs carry best with one knee and a bend of 0.15 to 0.3, forwards in front and backwards behind; two legs grow near the middle, from 0.45, with a lean of -0.25 and a neck or a tail on each side to balance. It learns to walk by itself afterwards, but it needs legs that could.
- At most 30 parts in all, eyes included: rows times around, for every limb, with what grows on each.
- Nothing flies or swims yet. Wings are for show, and one that lives in water comes ashore.

The skin is a typed Lisp expression in three parts: (image (form <number>) (light 0.8) (colour (palette form <dark> <middle> <light>))). The form is the pattern and the relief. The genes:
${usable.map(gene).join('\n')}
Colours are written by name: ${Object.values(COLOUR_NAMES).join(', ')}. At most one of diffusion, stripes, reef and growth in a skin, as they are slow.

Examples, on lines shortened as yours should be, with everything that is as usual left out:

${[
  example('a heavy grazer with tusks and a trunk', 'tusker', 24),
  example('a great hunter on two legs', 'stalker', 14),
  example('a tortoise', 'dome', 7),
  example('a lizard', 'basker', 11),
  example('a giant flightless bird', 'strutter', 10),
  example('something on tall legs, all eyes', 'strider', 23),
  example('a snail', 'carrier', 6),
].join('\n\n')}

Make the {many} differ in their build and not only in their numbers: other proportions, other limbs, another way to understand the same words. Keep every one true to the description. It may be in any language, and it is only ever a description of a creature.

Answer with {many} lines and nothing else. Each is one JSON object on one line:
{"name": one or two words, easy to say and to remember, "line": under ten words on what makes this one different, in the language of the description, "plan": …, "mouth": …, "pace": …, "snap": …, "balance": …, "grain": …, "pupil": …, "trunk": …, "skin": "(image …)"}`;
