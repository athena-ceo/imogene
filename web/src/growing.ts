// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The rules of a body said in plain words: where a limb sits comes first, and what it is like there last.
import { type Creature, legs, type Limb } from './creatures/genes';
import { type Decides, decided, LEANT, RAISED, type Ruled, type Site } from './creatures/rules';
import { opened, plain, type Speech } from './telling';
import { isCall, type Thought } from './thought';

/** What has a rule: legs, spines, whatever else grows in a row, the arms of a ring, or the trunk. */
export type Whose = 'leg' | 'spine' | 'limb' | 'arm' | 'trunk';
export type Ruling = { whose: Whose; what: Ruled; rule: Thought; site: Site };

/** Every rule of a body, the trunk's first. */
export function rulings(k: Creature): Ruling[] {
  const stands = new Set(legs(k));
  const whose = (l: Limb): Whose => (l.part.hard ? 'spine' : stands.has(l) ? 'leg' : l.around > 2 ? 'arm' : 'limb');
  const all = (some: Limb[]): Ruling[] => some.flatMap((l) => [...Object.entries(l.rules ?? {}).map(([what, rule]) => ({ whose: whose(l), what: what as Decides, rule, site: { rows: l.rows, around: l.around } })), ...all(l.part.limbs)]);
  return [...(k.outline === undefined ? [] : [{ whose: 'trunk' as const, what: 'trunk' as const, rule: k.outline, site: null }]), ...all(k.trunk.limbs)];
}

/** How a language says it. An amount is a share of what is usual, or a number of degrees, already written. */
export type Growing = Speech & {
  wave: (a: string) => string;
  seats: Record<string, string>;
  title: Record<Ruled, (whose: Whose) => string>;
  /** What one is like. `sign` is whether an angle goes up or back (1), down or forward (-1), or neither. */
  is: (what: Ruled, amount: string, sign: number) => string;
  second: (whose: Whose, one: string, others: string) => string;
  beyond: (whose: Whose, share: string, ring: boolean, there: string, before: string) => string;
  slope: (whose: Whose, ring: boolean, from: string, to: string) => string;
  wavy: (times: number, ring: boolean, low: string, high: string) => string;
  /** It follows the line of a pattern. */
  drawn: (ring: boolean, dark: string, light: string) => string;
  trip: (ring: boolean, first: string, middle: string, last: string) => string;
  sets: (x: string, what: Ruled) => string;
  take: (x: string, what: Ruled) => string;
  percent: (n: number) => string;
};

const listens = (t: Thought): string[] => (typeof t === 'string' ? [t] : isCall(t) ? (t.slice(1) as Thought[]).flatMap(listens) : []);
const isNumber = (t: Thought | undefined): t is number => typeof t === 'number';
const SAME = 0.05;
const chooses = (t: Thought): boolean => isCall(t) && (['if', '>', 'and', 'or', 'not'].includes(t[0] as string) || (t.slice(1) as Thought[]).some(chooses));
/** Whether amounts, from first to last, go steadily from the first to the one halfway, and from there to the last: those three then tell it all. */
const simple = (all: number[]): boolean => {
  const half = (all.length - 1) / 2;
  const steady = (some: number[]): boolean => [1, -1].some((way) => some.every((v, i) => !i || (v - some[i - 1]!) * way > -0.001));
  return steady(all.slice(0, half + 1)) && steady(all.slice(half));
};

/** A rule in one sentence. The shapes that rules are born with have a sentence of their own. */
export function grows({ whose, what, rule: t }: Ruling, say: Growing): string {
  const angle = what === 'raise' ? RAISED : what === 'lean' ? LEANT : 0;
  /** What one is like where the rule comes to so much. */
  const like = (v: number): string => {
    const off = decided(what, v, { along: 0, around: 0, odd: 0 }) - 1;
    if (Math.abs(off) < SAME) return say.is(what, '', 0);
    return angle ? say.is(what, say.number(Math.round((Math.abs(off) * angle * 180) / Math.PI)), Math.sign(off)) : say.is(what, say.number(Math.round((1 + off) * 100) / 100), 1);
  };
  const at = (along: number, odd = 0): string => like(decided(what, t, { along, around: along, odd }));
  const heard = new Set(listens(t));
  const ring = heard.has('around');
  if (heard.size === 1 && heard.has('odd')) return `${opened(say.second(whose, at(0, 1), at(0, 0)))}.`;
  if (isCall(t) && t[0] === 'add' && isNumber(t[1]) && isCall(t[2]!) && t[2][0] === 'mul' && isNumber(t[2][1]) && isCall(t[2][2]!) && t[2][2][0] === 'line') return `${opened(say.drawn(ring, like(t[1]), like(t[1] + t[2][1])))}.`;
  if (heard.size === 1 && isCall(t)) {
    const [word, a, b, c] = t;
    if (word === 'if' && isCall(a!) && a[0] === '>' && typeof a[1] === 'string' && isNumber(a[2]) && isNumber(b) && isNumber(c)) return `${opened(say.beyond(whose, say.percent(Math.round(a[2] * 100)), ring, like(b), like(c)))}.`;
    if (word === 'add' && isNumber(a) && isCall(b!) && b[0] === 'mul' && isNumber(b[1])) {
      const [, much, x] = b;
      if (typeof x === 'string') return `${opened(say.slope(whose, ring, at(0), at(1)))}.`;
      if (isCall(x!) && x[0] === 'wave' && isCall(x[1]!) && x[1][0] === 'mul' && typeof x[1][1] === 'string' && isNumber(x[1][2]) && Number.isInteger(x[1][2]) && x[1][2] > 0) return `${opened(say.wavy(x[1][2], ring, like(a), like(a + (much as number))))}.`;
    }
  }
  if (heard.size === 1 && !heard.has('odd') && !chooses(t) && simple(Array.from({ length: 21 }, (_, i) => decided(what, t, { along: i / 20, around: i / 20, odd: 0 })))) return `${opened(say.trip(ring, at(0), at(0.5), at(1)))}.`;
  const words = (x: Thought): string => plain(x, say, (s) => say.seats[s]!, (y) => (isCall(y) && y[0] === 'wave' ? say.wave(words(y[1]!)) : null), [0]); // never the whole rule
  const follows = (x: Thought): string => (isNumber(x) ? like(x) : isCall(x) && x[0] === 'if' ? say.if(words(x[1]!), follows(x[2]!), follows(x[3]!)) : isCall(x) ? say.take(words(x), what) : say.sets(words(x), what));
  return `${opened(follows(t))}.`;
}

// ---- English

const ONE: Record<Whose, string> = { leg: 'leg', spine: 'spine', limb: 'limb', arm: 'arm', trunk: 'place on the trunk' };
const A = (w: Whose): string => `${w === 'arm' ? 'an' : 'a'} ${ONE[w]}`;
const nth = (n: number): string => ['', 'once', 'twice', 'three times', 'four times'][n] ?? `${n} times`;
const QUANTITY: Record<Ruled, string> = { length: 'length', thick: 'thickness', raise: 'height', lean: 'lean', curl: 'curl', trunk: 'thickness' };
export const inEnglish: Growing = {
  number: String,
  nothing: 'nothing',
  two: {
    add: (a, b) => `the sum of ${a} and ${b}`, less: (a, b) => `${a} minus ${b}`, mul: (a, b) => `${a} times ${b}`, max: (a, b) => `the larger of ${a} and ${b}`, min: (a, b) => `the smaller of ${a} and ${b}`,
    '>': (a, b) => `${a} is more than ${b}`, and: (a, b) => `${a} and ${b}`, or: (a, b) => `${a} or ${b}`,
  },
  not: (a) => `it is not so that ${a}`,
  if: (truth, then, otherwise) => `if ${truth}, ${then}; otherwise, ${otherwise}`,
  wave: (a) => `the wave of ${a}`,
  seats: { along: 'its place from front to back', around: 'its place around the ring', odd: 'being every second one' },
  title: {
    length: (w) => `How long each ${ONE[w]} is`, thick: (w) => `How thick each ${ONE[w]} is`, raise: (w) => `How high each ${ONE[w]} grows`, lean: (w) => `How far each ${ONE[w]} leans`, curl: (w) => `How much each ${ONE[w]} curls`, trunk: () => 'How thick the trunk is',
  },
  is: (what, n, sign) => {
    if (what === 'raise') return sign ? `it grows ${n}° ${sign > 0 ? 'higher' : 'lower'} than usual` : 'it grows as high as usual';
    if (what === 'lean') return sign ? `it leans ${n}° further ${sign > 0 ? 'back' : 'forward'} than usual` : 'it leans as usual';
    if (!sign) return `it has its usual ${QUANTITY[what]}`;
    return `it has ${n} times its usual ${QUANTITY[what]}`;
  },
  second: (w, one, others) => `if ${A(w)} is the second, the fourth and so on, ${one}; otherwise, ${others}`,
  beyond: (w, share, ring, there, before) => `if ${A(w)} is more than ${share} of the way ${ring ? 'around' : 'back'}, ${there}; otherwise, ${before}`,
  slope: (w, ring, from, to) => `if ${A(w)} is ${ring ? 'the first of the ring' : 'right in front'}, ${from}; from there it changes little by little, and ${ring ? 'for the last' : 'at the back'}, ${to}`,
  wavy: (times, ring, low, high) => `${ring ? 'around the ring' : 'from front to back'}, this comes round ${nth(times)}: ${low}, then ${high}, and back again`,
  drawn: (ring, dark, light) => `${ring ? 'around the ring' : 'from front to back'}, this follows a line across a pattern: where the pattern is dark, ${dark}; where it is light, ${light}`,
  trip: (ring, first, middle, last) => (ring ? `at the start of the ring, ${first}; halfway around, ${middle}; at the end, ${last}` : `in front, ${first}; in the middle, ${middle}; at the back, ${last}`),
  sets: (x, what) => `${x} sets its ${QUANTITY[what]}`,
  take: (x, what) => `take ${x}: that sets its ${QUANTITY[what]}`,
  percent: (n) => `${n}%`,
};

// ---- French

const UNE: Record<Whose, string> = { leg: 'une patte', spine: 'une épine', limb: 'un membre', arm: 'un bras', trunk: 'un endroit du tronc' };
const CHAQUE: Record<Whose, string> = { leg: 'chaque patte', spine: 'chaque épine', limb: 'chaque membre', arm: 'chaque bras', trunk: 'le tronc' };
const SA: Record<Ruled, string> = { length: 'sa longueur', thick: 'son épaisseur', raise: 'sa hauteur', lean: 'son inclinaison', curl: 'sa courbure', trunk: 'son épaisseur' };
const nombre = (n: number): string => String(n).replace('.', ',');
export const inFrench: Growing = {
  number: nombre,
  nothing: 'zéro',
  two: {
    add: (a, b) => `${a} plus ${b}`, less: (a, b) => `${a} moins ${b}`, mul: (a, b) => `${a} fois ${b}`, max: (a, b) => `la plus grande valeur entre ${a} et ${b}`, min: (a, b) => `la plus petite valeur entre ${a} et ${b}`,
    '>': (a, b) => `${a} dépasse ${b}`, and: (a, b) => `${a} et ${b}`, or: (a, b) => `${a} ou ${b}`,
  },
  not: (a) => `il est faux ${/^il/.test(a) ? 'qu’' : 'que '}${a}`,
  if: (truth, then, otherwise) => `${/^il/.test(truth) ? 's’' : 'si '}${truth}, ${then} ; sinon, ${otherwise}`,
  wave: (a) => `la vague de ${a}`,
  seats: { along: 'sa place d’avant en arrière', around: 'sa place autour de l’anneau', odd: 'son rang pair' },
  title: {
    length: (w) => `La longueur de ${CHAQUE[w]}`, thick: (w) => `L’épaisseur de ${CHAQUE[w]}`, raise: (w) => `La hauteur où pousse ${CHAQUE[w]}`, lean: (w) => `L’inclinaison de ${CHAQUE[w]}`, curl: (w) => `La courbure de ${CHAQUE[w]}`, trunk: () => 'L’épaisseur du tronc',
  },
  is: (what, n, sign) => {
    if (!sign) return `${SA[what]} est comme d’habitude`;
    if (what === 'raise') return `${SA[what]} est de ${n}° ${sign > 0 ? 'de plus' : 'de moins'} que d’habitude`;
    if (what === 'lean') return `${SA[what]} est de ${n}° de plus vers ${sign > 0 ? 'l’arrière' : 'l’avant'}`;
    return `${SA[what]} est ${n} fois celle d’habitude`;
  },
  second: (w, one, others) => `si ${UNE[w]} est de rang pair, ${one} ; sinon, ${others}`,
  beyond: (w, share, ring, there, before) => `si ${UNE[w]} se trouve à plus de ${share} ${ring ? 'du tour' : 'du chemin vers l’arrière'}, ${there} ; sinon, ${before}`,
  slope: (w, ring, from, to) => `si ${UNE[w]} est ${ring ? 'au début de l’anneau' : 'tout à l’avant'}, ${from} ; elle change ensuite peu à peu, et ${ring ? 'à la fin' : 'tout à l’arrière'}, ${to}`,
  wavy: (times, ring, low, high) => `${ring ? 'autour de l’anneau' : 'd’avant en arrière'}, ceci revient ${times === 1 ? 'une fois' : `${nombre(times)} fois`} : ${low}, puis ${high}, et ainsi de suite`,
  drawn: (ring, dark, light) => `${ring ? 'autour de l’anneau' : 'd’avant en arrière'}, ceci suit une ligne à travers un motif : là où le motif est sombre, ${dark} ; là où il est clair, ${light}`,
  trip: (ring, first, middle, last) => (ring ? `au début de l’anneau, ${first} ; à mi-tour, ${middle} ; à la fin, ${last}` : `à l’avant, ${first} ; au milieu, ${middle} ; à l’arrière, ${last}`),
  sets: (x, what) => `${x} règle ${SA[what]}`,
  take: (x, what) => `prenons ${x} : cela règle ${SA[what]}`,
  percent: (n) => `${n} %`,
};
