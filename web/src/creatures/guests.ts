// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a creature takes from the warm pond: a pattern, read along one line, or a body shape, for its crest or its back, and
// a behaviour for its mind. Each has a copy of its own, and nothing here draws.
import { HEARD, natural, type Bent, type Urge, URGES } from '../ecosystem/mind';
import { isCall, kindOf, type Thought } from '../thought';
import { type Creature, type Genes, type Limb, make } from './genes';
import { between, type Decides, HEIGHTS, type Ruled } from './rules';

export type Guest = { sort: 'pattern'; line: number[] } | { sort: 'shape'; rule: Thought } | { sort: 'behaviour'; urge: Urge; rule: Thought };

const CREST = 4; // spines in a row, for it to have a crest
/** Its tallest crest, or its back if it has none. */
const crest = ({ trunk }: Pick<Genes, 'trunk'>): Limb | null => trunk.limbs.filter((l) => l.part.hard && l.rows >= CREST).sort((a, b) => b.part.length * b.rows - a.part.length * a.rows)[0] ?? null;
export const crested = (k: Pick<Genes, 'trunk'>): boolean => !!crest(k);

const HEIGHT = { crest: [0.35, 1.7], back: [0.55, 1.6] } as const; // where a pattern is darkest and lightest, against what is usual
/** One with a guest in it, or null if that would change nothing. The one it was stays as it is. */
export function hosting(k: Creature, guest: Guest): Creature | null {
  const own = structuredClone(k);
  if (guest.sort === 'behaviour') own.mind = { ...own.mind, [guest.urge]: guest.rule };
  else {
    const spines = crest(own);
    const [low, high] = HEIGHT[spines ? 'crest' : 'back'];
    const rule: Thought = guest.sort === 'shape' ? guest.rule : ['add', low, ['mul', Math.round((high - low) * 100) / 100, ['line', 'along', ...guest.line]]];
    if (spines) spines.rules = { ...spines.rules, length: rule };
    else own.outline = rule;
  }
  make.settle(own);
  return lives(own, guest) && !lives(k, guest) ? own : null;
}

/** Every rule of a body that could be a shape of its own: it says how large, from the place along a row or a trunk alone. */
export type Shape = { what: Ruled; rule: Thought };
const LARGE: Decides[] = ['length', 'thick'];
/** Whether what a rule decides is how large something is. */
export const sizes = (what: Ruled): boolean => what === 'trunk' || LARGE.includes(what);
export function shapes({ trunk, outline }: Pick<Genes, 'trunk' | 'outline'>): Shape[] {
  const all = (some: Limb[]): Shape[] => some.flatMap((l) => [...LARGE.flatMap((what) => (l.rules?.[what] === undefined ? [] : [{ what, rule: l.rules[what] }])), ...all(l.part.limbs)]);
  return [...(outline === undefined ? [] : [{ what: 'trunk' as const, rule: outline }]), ...all(trunk.limbs)];
}
const words = (t: Thought): string[] => (typeof t === 'string' ? [t] : isCall(t) ? [t[0], ...(t.slice(1) as Thought[]).flatMap(words)] : []);
/** Whether a rule means the same in any body, and in an image. One that has a pattern in it is that pattern's. */
export const travels = (t: Thought): boolean => {
  const all = words(t);
  return all.includes('along') && !all.some((w) => ['odd', 'around', 'line'].includes(w));
};
/** Whether what it says depends on anything that the animal feels. By chance some become a mere amount, which is no tendency. */
const listens = (t: Thought): boolean => words(t).some((w) => (HEARD as readonly string[]).includes(w));
/** The behaviours that are its own. */
export const behaviours = (mind: Bent | undefined): { urge: Urge; rule: Thought }[] => URGES.flatMap((urge) => (mind?.[urge] === undefined || !isCall(mind[urge]) || !listens(mind[urge]) || natural(urge, mind[urge]) ? [] : [{ urge, rule: mind[urge] }]));

const LIKE = { shape: 0.2, line: 0.08 }; // how far apart two are at most, on average, that count as one
export const alikeShapes = (a: Thought, b: Thought): boolean => kindOf(a) === kindOf(b) && between('trunk', a, b, null) < LIKE.shape;
const lines = (t: Thought): readonly Thought[][] => (!isCall(t) ? [] : t[0] === 'line' ? [t.slice(2) as Thought[]] : (t.slice(1) as Thought[]).flatMap(lines));
/** Whether a creature has such a guest, whatever has become of it since. */
export function lives(k: Pick<Genes, 'trunk' | 'outline' | 'mind'>, guest: Guest): boolean {
  if (guest.sort === 'behaviour') return behaviours(k.mind).some((b) => b.urge === guest.urge && kindOf(b.rule) === kindOf(guest.rule));
  if (guest.sort === 'shape') return shapes(k).some(({ rule }) => alikeShapes(rule, guest.rule));
  return shapes(k).some(({ rule }) => lines(rule).some((l) => l.reduce<number>((sum, v, i) => sum + Math.abs((v as number) - guest.line[i]!), 0) / HEIGHTS < LIKE.line));
}

const PLAIN = 0.12; // a pattern with less between its darkest and its lightest place is flat along that line
/** The line read from left to right across the middle of a picture in grey: how light it is, from 0 to 1. */
export function lineOf({ data, width, height }: { data: ArrayLike<number>; width: number; height: number }): number[] | null {
  const half = Math.max(1, Math.round(width / 100));
  const light = (x: number, y: number): number => {
    let sum = 0;
    for (let i = -half; i <= half; i++) for (let j = -half; j <= half; j++) sum += data[4 * ((y + j) * width + x + i)]!;
    return sum / (2 * half + 1) ** 2 / 255;
  };
  const all = Array.from({ length: HEIGHTS }, (_, k) => light(Math.round(width * (0.05 + (0.9 * k) / (HEIGHTS - 1))), Math.round(height / 2)));
  const [low, high] = [Math.min(...all), Math.max(...all)];
  return high - low < PLAIN ? null : all.map((v) => Math.round(((v - low) / (high - low)) * 100) / 100);
}
