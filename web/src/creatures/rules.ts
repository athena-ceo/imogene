// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How one row of legs or spines, or one trunk, is not the same all along: a formula says what each limb is like, from where it
// sits. The parts of real bodies are told apart in the same way (Lewis Wolpert, 1969).
import { any, language, long, type Thought, WORDS, type Vocabulary } from '../thought';
import { type Chance, cos } from './exact';
import type { Limb, Part } from './genes';

/** Where a limb sits: `along` its row, from 0 in front to 1 at the back; `around` its ring, from 0 to 1; and `odd`, 1 for every second one. */
export const SEATS = ['along', 'around', 'odd'] as const;
export type Seat = Record<(typeof SEATS)[number], number>;
/** What a rule may decide of a limb, and between which numbers. 1 is as its other genes have it, always. */
export const DECIDES = { length: [0.3, 2], thick: [0.4, 2], raise: [0, 2.4], lean: [0, 2], curl: [-1, 2] } as const;
export type Decides = keyof typeof DECIDES;
export type Rules = Partial<Record<Decides, Thought>>;
const OUTLINE = [0.35, 1.9] as const; // how thick a trunk may be somewhere, against its other genes
export type Ruled = Decides | 'trunk';

/** The words of all formulas, and one more: it rises and falls once for each whole number. */
export const SPOKEN: Vocabulary = { ...WORDS, wave: { takes: ['amount'], gives: 'amount', is: (a) => 0.5 - 0.5 * cos(a! * 6.283185307179586) } };
const [LONGEST, TOP] = [15, 4];

const worth = (t: Thought, seat: Seat): number => (typeof t === 'number' ? t : typeof t === 'string' ? seat[t as keyof Seat] : SPOKEN[t[0]]!.is(...(t.slice(1) as Thought[]).map((a) => worth(a, seat))));
/** What a rule comes to at a seat. */
export function decided(what: Ruled, t: Thought, seat: Seat): number {
  const [low, high] = what === 'trunk' ? OUTLINE : DECIDES[what];
  return Math.min(high, Math.max(low, worth(t, seat)));
}

const PAIR = 2;
/** The seat of one limb. The two of a pair have the same: they are alike. */
export const seatOf = ({ rows, around }: Pick<Limb, 'rows' | 'around'>, row: number, i: number): Seat => ({
  along: rows > 1 ? row / (rows - 1) : 0, around: around === PAIR ? 0 : i / around, odd: (around === PAIR ? row : row + i) % 2,
});
export const RAISED = 1.1; // radians higher on the side of the body, for 1 more
export const LEANT = 0.9;

/** A limb as its rules have it at a seat. */
export function seated(l: Limb, row: number, i: number): { part: Part; out: number; lean: number } {
  const { part, out, lean, rules } = l;
  if (!rules) return { part, out, lean };
  const seat = seatOf(l, row, i);
  const by = (what: Decides): number => (rules[what] === undefined ? 1 : decided(what, rules[what], seat));
  return { part: { ...part, length: part.length * by('length'), radius: part.radius * by('thick'), curl: part.curl * by('curl') }, out: out + (by('raise') - 1) * RAISED, lean: Math.min(1.45, Math.max(-1.45, lean + (by('lean') - 1) * LEANT)) };
}
/** How thick a trunk is at a place along it, against what its other genes say. */
export const outlined = (outline: Thought, along: number): number => decided('trunk', outline, { along, around: 0, odd: 0 });

/** Where rules can make a difference: a row of limbs, a ring of them, or a trunk. */
export type Site = Pick<Limb, 'rows' | 'around'> | null;
const PLACES_OF_TRUNK = 12;
const seats = (site: Site): Seat[] =>
  site ? Array.from({ length: site.rows * site.around }, (_, n) => seatOf(site, Math.floor(n / site.around), n % site.around)) : Array.from({ length: PLACES_OF_TRUNK }, (_, k) => ({ along: k / (PLACES_OF_TRUNK - 1), around: 0, odd: 0 }));
/** How far a rule sets some apart from others. One that makes no difference is no rule. */
export function spread(what: Ruled, t: Thought, site: Site): number {
  const all = seats(site).map((s) => decided(what, t, s));
  return Math.max(...all) - Math.min(...all);
}

/** What is given as a formula, if it is one, with its numbers in bounds: it may come from Claude, or from a browser. */
function sound(t: unknown, gives: 'amount' | 'truth' = 'amount', deep = 0): Thought | null {
  if (typeof t === 'number') return gives === 'amount' && Number.isFinite(t) ? Math.round(Math.min(TOP, Math.max(0, t)) * 100) / 100 : null;
  if (typeof t === 'string') return gives === 'amount' && (SEATS as readonly string[]).includes(t) ? t : null;
  if (!Array.isArray(t) || deep > LONGEST || typeof t[0] !== 'string' || !Object.hasOwn(SPOKEN, t[0])) return null;
  const { takes, gives: own } = SPOKEN[t[0]]!;
  if (own !== gives || t.length !== takes.length + 1) return null;
  const parts = takes.map((k, i) => sound(t[i + 1], k, deep + 1));
  return parts.includes(null) ? null : [t[0], ...(parts as Thought[])];
}
/** How unlike two rules make the limbs of a site, on average: none leaves them as usual. */
export function between(what: Ruled, a: Thought | undefined, b: Thought | undefined, site: Site): number {
  const all = seats(site);
  return all.reduce((sum, s) => sum + Math.abs(decided(what, a ?? 1, s) - decided(what, b ?? 1, s)), 0) / all.length;
}
const FELT = 0.05; // less, and nobody would see it
/** A rule that says something there, or nothing. */
export function settled(what: Ruled, given: unknown, site: Site): Thought | undefined {
  const t = sound(given);
  return t !== null && long(t) <= LONGEST && spread(what, t, site) > FELT ? t : undefined;
}
export function settledRules(given: unknown, site: Site): Rules | undefined {
  if (!given || typeof given !== 'object') return undefined;
  const own = (Object.keys(DECIDES) as Decides[]).flatMap((what) => {
    const t = settled(what, (given as Rules)[what], site);
    return t === undefined ? [] : [[what, t] as const];
  });
  return own.length ? Object.fromEntries(own) : undefined;
}

// ---- how rules begin, and change from parent to child

const listening = (leaf: (share: number) => string) => language({ words: SPOKEN, longest: LONGEST, top: TOP, leaf: (_, share) => leaf(share) });
const TO = { row: listening((s) => (s < 0.75 ? 'along' : 'odd')), ring: listening((s) => (s < 0.7 ? 'around' : 'odd')), trunk: listening(() => 'along') };
const kind = (site: Site): keyof typeof TO => (!site ? 'trunk' : site.rows > 1 ? 'row' : 'ring');

const number = (c: Chance): number => Math.round((0.3 + 1.5 * c()) * 100) / 100;
/** A first rule: a choice, a wave, a slope or a peak. */
function first(c: Chance, site: Site): Thought {
  const at = c() < 0.75 && site ? (kind(site) === 'ring' ? 'around' : 'along') : site ? 'odd' : 'along';
  if (at === 'odd') return ['if', ['>', 'odd', 0.5], number(c), number(c)];
  const shape = c();
  if (shape < 0.4) return ['if', ['>', at, Math.round((0.15 + 0.7 * c()) * 100) / 100], number(c), number(c)];
  if (shape < 0.65) return ['add', number(c), ['mul', number(c), ['wave', ['mul', at, 1 + Math.floor(c() * 3)]]]];
  if (shape < 0.85) return ['add', number(c), ['mul', number(c), at]];
  return ['max', ['less', number(c), at], ['mul', at, number(c)]];
}
const PLAIN_TO_SEE = 0.3;
const TRIES = 8;
/** A new rule that shows, or none if chance finds none. */
export function begun(what: Ruled, c: Chance, site: Site): Thought | undefined {
  for (let k = 0; k < TRIES; k++) {
    const t = first(c, site);
    if (spread(what, t, site) > PLAIN_TO_SEE) return t;
  }
  return undefined;
}
export const altered = (t: Thought, c: Chance, site: Site): Thought => TO[kind(site)].changed(t, c);
export const anyRule = (c: Chance): Decides => any(c, Object.keys(DECIDES) as Decides[]);
