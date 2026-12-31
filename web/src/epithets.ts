// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What to call a body shape or a behaviour that waits in the warm pond, and what each does, in a body and in an image.
import { decided } from './creatures/rules';
import { BORN_WITH, HEARD, SENSES, type Sense, strength, type Urge, URGES } from './ecosystem/mind';
import { isCall, type Thought } from './thought';

/** How a shape goes from head to tail. `humps` is how often it rises and falls again. */
export type Course = { is: 'rises' | 'falls' | 'ends' | 'middle' | 'up' | 'down' } | { is: 'humps'; humps: number };
const PLACES = 48;
const TURNS = 0.25; // of the whole difference, before a rise or a fall counts
const SUDDEN = { most: 0.6, within: 10 }; // of it, between a few places
export function course(rule: Thought): Course {
  const all = Array.from({ length: PLACES + 1 }, (_, k) => decided('trunk', rule, { along: k / PLACES, around: 0, odd: 0 }));
  const whole = Math.max(...all) - Math.min(...all);
  const leap = all.some((v, k) => k >= SUDDEN.within && Math.abs(v - all[k - SUDDEN.within]!) > SUDDEN.most * whole);
  const ways: number[] = []; // up and down, in turn
  let [low, high] = [all[0]!, all[0]!];
  for (const v of all) {
    const way = v - low > TURNS * whole ? 1 : high - v > TURNS * whole ? -1 : 0;
    if (way && way !== ways.at(-1)) ways.push(way), ([low, high] = [v, v]);
    // from the last turn on, only the way back counts
    if (ways.at(-1) === 1) (high = Math.max(high, v)), (low = Math.max(low, way === 1 ? v : low));
    else if (ways.at(-1) === -1) (low = Math.min(low, v)), (high = Math.min(high, way === -1 ? v : high));
    else [low, high] = [Math.min(low, v), Math.max(high, v)];
  }
  const humps = ways.filter((w, k) => w === 1 || (!k && w === -1)).length;
  if (ways.length === 1) return leap ? { is: ways[0]! > 0 ? 'up' : 'down' } : { is: ways[0]! > 0 ? 'rises' : 'falls' };
  if (ways.length === 2) return { is: ways[0]! > 0 ? 'middle' : 'ends' };
  return { is: 'humps', humps };
}

const TRIED = 160;
/** What a behaviour follows, the strongest first: a sense, or another urge, and whether more of it makes for more of this, or less. */
export function follows(rule: Thought): { what: string; rising: boolean; more: boolean }[] {
  const all = new Map<string, { what: string; rising: boolean }>();
  const listen = (t: Thought): void => {
    if (typeof t === 'string') all.set(t, { what: t, rising: false });
    else if (isCall(t) && t[0] === 'rising') all.set(`rising ${t[1]}`, { what: t[1] as string, rising: true });
    else if (isCall(t)) (t.slice(1) as Thought[]).forEach(listen);
  };
  listen(rule);
  let state = 7;
  const chance = (): number => (state = (state * 16807) % 2147483647) / 2147483647;
  const moments = Array.from({ length: TRIED }, () => ({ felt: HEARD.map(chance), rising: SENSES.map(chance) }));
  return [...all.values()]
    .map(({ what, rising }) => {
      const at = rising ? SENSES.indexOf(what as Sense) : HEARD.indexOf(what as Sense);
      const as = (v: number): number =>
        moments.reduce((sum, m) => sum + strength(rule, rising ? { ...m, rising: m.rising.with(at, v) } : { ...m, felt: m.felt.with(at, v) }), 0) / TRIED;
      return { what, rising, by: as(1) - as(0) };
    })
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by))
    .map(({ what, rising, by }) => ({ what, rising, more: by >= 0 }));
}
/** How a behaviour is put together, for what it does in an image: a choice between patterns, the higher or the lower of two, or another way. */
export function choice(rule: Thought): 'if' | 'max' | 'min' | 'other' {
  if (!isCall(rule)) return 'other';
  const plain = rule.slice(1).every((a) => typeof a === 'string');
  if (rule[0] === 'if' && isCall(rule[1]!) && rule[1][0] === '>' && typeof rule[1][1] === 'string' && typeof rule[1][2] === 'number' && typeof rule[2] === 'string' && typeof rule[3] === 'string') return 'if';
  return plain && (rule[0] === 'max' || rule[0] === 'min') ? rule[0] : 'other';
}

/** How a language says them. */
export type Epithets = {
  shape: (c: Course) => string;
  shaped: (c: Course) => string;
  shapes: (c: Course) => string; // in an image
  does: Record<Urge, string>;
  /** When: more of it, or less. */
  when: Record<Sense | Urge, [string, string]>;
  growing: Record<Sense, [string, string]>;
  second: (name: string, when: string) => string;
  chooses: Record<ReturnType<typeof choice>, string>; // in an image
};

/** A name that nothing else in the pond has. */
export function epithet(urge: Urge | '', rule: Thought, say: Epithets, taken: readonly string[]): string {
  const every = urge ? follows(rule) : [];
  // what every animal does by nature is not what makes it this one
  const usual = urge ? follows(BORN_WITH.urges[URGES.indexOf(urge)]!) : [];
  const own = every.filter((f) => !usual.some((u) => u.what === f.what && u.rising === f.rising && u.more === f.more));
  const [first, second] = own.length ? own : every;
  const when = ({ what, rising, more }: NonNullable<typeof first>): string => (rising ? say.growing[what as Sense] : say.when[what as Sense | Urge])[more ? 0 : 1];
  const name = urge ? `${say.does[urge]}${first ? ` ${when(first)}` : ''}` : say.shape(course(rule));
  const all = [name, ...(second ? [say.second(name, when(second))] : [])];
  for (let n = 2; ; n++) {
    const free = all.find((x) => !taken.includes(x));
    if (free) return free;
    all.push(`${name} ${n}`);
  }
}

// ---- English

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const many = (n: number): string => NUMBERS[n] ?? String(n);
const big = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
export const inEnglish: Epithets = {
  shape: (c) => (c.is === 'humps' ? `${big(many(c.humps))} humps` : { rises: 'High behind', falls: 'High in front', ends: 'High at both ends', middle: 'High in the middle', up: 'A step up', down: 'A step down' }[c.is]),
  shaped: (c) =>
    c.is === 'humps' ? `From head to tail, it swells ${many(c.humps)} times.` : { rises: 'Low in front, then higher and higher towards the tail.', falls: 'Tall in front, then lower and lower towards the tail.', ends: 'Tall in front, low in the middle, tall again behind.', middle: 'Low in front, tall in the middle, low again behind.', up: 'Low in front, then tall all at once.', down: 'Tall in front, then low all at once.' }[c.is],
  shapes: (c) =>
    c.is === 'humps' ? `every rise of the image becomes ${many(c.humps)} waves.` : { rises: 'what stood high stays high, and only the heights change.', falls: 'what was high becomes low, and what was low becomes high.', ends: 'what was low in the image stands up as high as what was high.', middle: 'only what was neither high nor low stands up.', up: 'it parts into low ground and high ground, with hardly a slope between them.', down: 'it parts into low ground and high ground, and what was high is now the low one.' }[c.is],
  does: { eat: 'Eats', hunt: 'Hunts', flee: 'Flees', herd: 'Joins its own', rest: 'Rests' },
  when: {
    hunger: ['when hungry', 'when full'], danger: ['near danger', 'when it is safe'], prey: ['when prey is in sight', 'when no prey is in sight'], food: ['where food is good', 'where food is poor'], company: ['in company', 'when alone'], tired: ['when tired', 'when fresh'],
    age: ['more as it ages', 'less as it ages'], hidden: ['when well hidden', 'when easy to see'], sheltered: ['under shelter', 'in the open'], ripe: ['when ready to breed', 'until ready to breed'], hurt: ['when hurt', 'when unhurt'],
    eat: ['when it longs to eat', 'when it has no wish to eat'], hunt: ['when it longs to hunt', 'when it has no wish to hunt'], flee: ['when afraid', 'when unafraid'], herd: ['when it longs for its own', 'when it cares little for its own'], rest: ['when it longs to rest', 'when it has no wish to rest'],
  },
  growing: {
    hunger: ['as hunger grows', 'unless hunger grows'], danger: ['as danger grows', 'unless danger grows'], prey: ['as prey comes near', 'unless prey comes near'], food: ['as food gets better', 'unless food gets better'], company: ['as others come', 'unless others come'], tired: ['as it tires', 'unless it tires'],
    age: ['as time goes by', 'unless time goes by'], hidden: ['as it blends in', 'unless it blends in'], sheltered: ['as it finds shelter', 'unless it finds shelter'], ripe: ['as it gets ready to breed', 'unless it gets ready to breed'], hurt: ['as soon as it is hurt', 'unless it is being hurt'],
  },
  second: (name, when) => `${name}, and ${when}`,
  chooses: { if: 'where one of its patterns is strong, a second one shows. Elsewhere, a third.', max: 'of two of its patterns, the higher one shows.', min: 'of two of its patterns, the lower one shows.', other: 'each thing that it senses becomes a pattern of the image, and it decides how much of each one shows.' },
};

// ---- French

const NOMBRES = ['aucune', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'];
const combien = (n: number): string => NOMBRES[n] ?? String(n);
export const inFrench: Epithets = {
  shape: (c) => (c.is === 'humps' ? `${big(combien(c.humps))} bosses` : { rises: 'Haut derrière', falls: 'Haut devant', ends: 'Haut aux deux bouts', middle: 'Haut au milieu', up: 'Une marche qui monte', down: 'Une marche qui descend' }[c.is]),
  shaped: (c) =>
    c.is === 'humps' ? `De la tête à la queue, cela gonfle ${combien(c.humps)} fois.` : { rises: 'Bas devant, puis de plus en plus haut vers la queue.', falls: 'Haut devant, puis de plus en plus bas vers la queue.', ends: 'Haut devant, bas au milieu, haut de nouveau derrière.', middle: 'Bas devant, haut au milieu, bas de nouveau derrière.', up: 'Bas devant, puis haut d’un seul coup.', down: 'Haut devant, puis bas d’un seul coup.' }[c.is],
  shapes: (c) =>
    c.is === 'humps' ? `chaque relief de l’image devient ${combien(c.humps)} vagues.` : { rises: 'ce qui était haut le reste, seules les hauteurs changent.', falls: 'ce qui était haut devient bas, et ce qui était bas devient haut.', ends: 'ce qui était bas dans l’image se dresse aussi haut que ce qui était haut.', middle: 'seul se dresse ce qui n’était ni haut ni bas.', up: 'elle se partage en terres basses et terres hautes, presque sans pente entre les deux.', down: 'elle se partage en terres basses et terres hautes, et ce qui était haut est maintenant bas.' }[c.is],
  does: { eat: 'Mange', hunt: 'Chasse', flee: 'Fuit', herd: 'Rejoint les siens', rest: 'Se repose' },
  when: {
    hunger: ['quand il a faim', 'quand il est repu'], danger: ['près du danger', 'loin du danger'], prey: ['quand une proie est en vue', 'quand aucune proie n’est en vue'], food: ['là où on mange bien', 'là où on mange mal'], company: ['en compagnie', 'quand il est seul'], tired: ['quand il est fatigué', 'quand il est frais'],
    age: ['plus en vieillissant', 'moins en vieillissant'], hidden: ['quand il se voit mal', 'quand il se voit bien'], sheltered: ['à l’abri', 'à découvert'], ripe: ['quand il est prêt à avoir un petit', 'tant qu’il n’est pas prêt à avoir un petit'], hurt: ['quand il est blessé', 'quand il est indemne'],
    eat: ['quand il a très envie de manger', 'quand il n’a pas envie de manger'], hunt: ['quand il a très envie de chasser', 'quand il n’a pas envie de chasser'], flee: ['quand il a peur', 'quand il n’a pas peur'], herd: ['quand les siens lui manquent', 'quand les siens ne lui manquent pas'], rest: ['quand il a très envie de se reposer', 'quand il n’a pas envie de se reposer'],
  },
  growing: {
    hunger: ['à mesure que la faim monte', 'sauf si la faim monte'], danger: ['à mesure que le danger monte', 'sauf si le danger monte'], prey: ['quand une proie approche', 'sauf si une proie approche'], food: ['quand on mange de mieux en mieux', 'sauf si on mange de mieux en mieux'], company: ['quand d’autres arrivent', 'sauf si d’autres arrivent'], tired: ['à mesure qu’il se fatigue', 'sauf s’il se fatigue'],
    age: ['à mesure que le temps passe', 'sauf si le temps passe'], hidden: ['à mesure qu’il se fond dans le décor', 'sauf s’il se fond dans le décor'], sheltered: ['dès qu’il trouve un abri', 'sauf s’il trouve un abri'], ripe: ['quand il sera bientôt prêt à avoir un petit', 'sauf s’il est bientôt prêt à avoir un petit'], hurt: ['dès qu’on le blesse', 'sauf si on le blesse'],
  },
  second: (name, when) => `${name}, et ${when}`,
  chooses: { if: 'là où l’un de ses motifs est fort, on en voit un deuxième. Ailleurs, un troisième.', max: 'de deux de ses motifs, on voit le plus haut.', min: 'de deux de ses motifs, on voit le plus bas.', other: 'chaque chose qu’il ressent devient un motif de l’image, et il décide de ce qu’on voit de chacun.' },
};
