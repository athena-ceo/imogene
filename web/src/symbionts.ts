// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What waits in the warm pond, as the screens need it: what a creature would take in, who has it already, and its name.
import { type Hosted, type Sort, type Symbiont, api } from './api';
import { chance } from './creatures/exact';
import { type Guest, hosting, lineOf, lives } from './creatures/guests';
import { type Genes, genesOf } from './creatures/genes';
import type { Founder, Kind } from './creatures/home';
import type { Tree } from './drawing/plan';
import type { Urge } from './ecosystem/mind';
import type { Spread } from './ecosystem/spreading';
import { epithet } from './epithets';
import { type Tone, propose, tone } from './naming';
import { TOGETHER } from './pond';
import { pixels } from './studio';
import { heard, kindOf, said, type Thought } from './thought';
import type { Words } from './words';

export const SORTS: readonly Sort[] = ['pattern', 'shape', 'behaviour'];
/** `rule` is the formula of a shape or of a behaviour, `line` how light a pattern is along a line across it. */
export type Known = Symbiont & { rule: Thought | null; line: number[] | null; tone: Tone };

const NONE: string[] = [];
const [WIDE, HIGH] = [48, 36]; // as `pixels` draws
const lines = new Map<string, Promise<number[] | null>>();
/** The line of a pattern: it is read in grey, whatever its colours are. */
function lineAcross({ formula, image }: Symbiont): Promise<number[] | null> {
  let line = lines.get(formula);
  if (!line) {
    const form = (image.tree as unknown as [string, [string, Tree]])[1][1];
    line = pixels(['free', ['grey', form]] as unknown as Tree, NONE).then((data) => lineOf({ data, width: WIDE, height: HIGH }));
    line.catch(() => lines.delete(formula));
    lines.set(formula, line);
  }
  return line;
}

export const known = (all: readonly Symbiont[]): Promise<Known[]> =>
  Promise.all(
    all.map(async (s) => {
      const pattern = s.sort === 'pattern';
      return { ...s, rule: pattern ? null : heard(s.formula), line: pattern ? await lineAcross(s) : null, tone: tone(await pixels(s.image.tree, NONE)) };
    }),
  );

/** What a creature would take in, or null if there is nothing in it for one. */
export function guestOf({ sort, urge, rule, line }: Known): Guest | null {
  if (sort === 'pattern') return line && { sort, line };
  if (rule === null) return null;
  return sort === 'shape' ? { sort, rule } : { sort, urge: urge as Urge, rule };
}

/** Those that have each of them, the latest first. */
export function hostsAmong<K extends { genes: Genes }>(all: readonly Known[], animals: readonly K[]): Record<string, K[]> {
  return Object.fromEntries(
    all.map((s) => {
      const guest = guestOf(s);
      return [s.id, guest ? animals.filter((k) => lives(k.genes, guest)).reverse() : []];
    }),
  );
}
/** In how many of the person's animals each one lives. Only a pond that is nearly full has to know. */
export async function hosted(there: readonly Symbiont[]): Promise<Hosted> {
  if (there.length <= TOGETHER - 2) return {};
  const [all, { creatures }, founders] = await Promise.all([known(there), api.creatures(), import('./creatures/founders.json')]);
  const first = (founders.default as unknown as Founder[]).filter((f) => !creatures.some((b) => b.founder === f.name)).map((f) => f.creature);
  return Object.fromEntries(Object.entries(hostsAmong(all, [...first.map((genes) => ({ genes })), ...creatures.filter((b) => b.kept)])).map(([id, some]) => [id, some.length]));
}

const TOGETHER_IN = 2; // drop in from the island at once
type Told = { formula: string; urge: Urge | ''; animals: number; families: number };
/** What spreads on the island is told of once for each kind, the most widespread first. The server knows those that were in the pond before. */
export function dropping(tell: (found: Told[]) => Promise<unknown>): (all: readonly Spread[]) => void {
  const known = new Set<string>();
  const kind = (s: Spread): string => `${s.urge} ${kindOf(s.rule)}`;
  return (all) => {
    const found = all.filter((s) => !known.has(kind(s))).slice(0, TOGETHER_IN);
    if (!found.length) return;
    for (const s of found) known.add(kind(s));
    void tell(found.map(({ rule, ...s }) => ({ ...s, formula: said(rule) }))).catch(() => found.forEach((s) => known.delete(kind(s)))); // life goes on without, and it is told again
  };
}

/** How many young of a brood take something in. */
const TAKING = { none: 0, few: 1, many: 3 } as const;
export type Share = keyof typeof TAKING;
export const shareOf = (takes: readonly string[] | undefined): Share => (Object.keys(TAKING) as Share[]).find((s) => TAKING[s] === (takes?.length ?? 0)) ?? 'many';
/** Those of the pond that some young are to take in, as chance has it. */
export function handedOut(there: readonly { id: string }[], share: Share, seed: number): string[] {
  const c = chance(seed);
  const order = there.map(({ id }) => ({ id, at: c() })).sort((a, b) => a.at - b.at);
  return order.length ? Array.from({ length: TAKING[share] }, (_, k) => order[k % order.length]!.id) : [];
}
/** Which of so many young takes in which: as chance has it, and never two in one. */
export function takers(takes: readonly string[], young: number, seed: number): (string | undefined)[] {
  const c = chance(seed + 1);
  const all = Array.from({ length: young }, (_, k) => ({ k, at: c() })).sort((a, b) => a.at - b.at);
  const own: (string | undefined)[] = Array(young).fill(undefined);
  takes.slice(0, young).forEach((id, i) => (own[all[i]!.k] = id));
  return own;
}

/** An animal to show a body shape or a behaviour by: the one it came from, or another that has it, or else one that could. */
export function sitterOf(s: Known, hosts: readonly Kind[], kinds: readonly Kind[]): Kind | null {
  const own = hosts.find((k) => k.beast?.id === s.creature && s.creature) ?? hosts[0];
  if (own || !kinds.length) return own ?? null;
  const from = Math.floor(seedOf(s.id) * kinds.length);
  const guest = guestOf(s);
  for (let k = 0; guest && k < kinds.length; k++) {
    const one = kinds[(from + k) % kinds.length]!;
    const made = hosting({ ...one.genes, skin: 0 }, guest);
    if (made) return { ...one, key: `${one.key} ${s.id}`, genes: genesOf(made) };
  }
  return null;
}
const seedOf = (id: string): number => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) / 9973;

/** A name for each, from what it draws and its colour, or from what it does, never the same twice. */
export function called(all: readonly Known[], t: Words): Record<string, string> {
  const names: Record<string, string> = {};
  for (const s of all) {
    const taken = Object.values(names);
    names[s.id] = s.rule === null ? propose(t.naming, s.image.tree, s.tone, s.id, taken) : epithet(s.urge, s.rule, t.pond.epithets, taken);
  }
  return names;
}
