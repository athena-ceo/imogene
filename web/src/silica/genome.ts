// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The genes of a skeleton, and how they vary from parent to child.
import { type Chance, chance } from '../creatures/exact';
import { FORMS, type Form, inside, numbers } from './form';
import { clamp } from './space';

/** The least and the most of each gene. */
export const GENES = {
  tiles: [60, 2400], relax: [1, 14], grade: [-0.7, 0.7], // how many tiles, how regular, and finer towards which end
  feed: [0.031, 0.057], spots: [0, 1], grain: [0.2, 0.9], // the chemical signal: its pattern, from mazes to spots, and its scale
  guide: [0, 1], swirl: [-1, 1], climb: [-1, 1], wander: [0, 1], scent: [0, 1], nerve: [-1, 0.5], // the guiding signal, and how far off it one may go
  silica: [2.2, 5], food: [0.35, 4], // what it is given
  spines: [0, 0.5], reach: [1, 7], length: [0.08, 1.1], stout: [0.7, 2.6], curl: [-1, 1], blades: [0, 5],
  hole: [0.3, 0.88], uneven: [-0.8, 0.8], round: [0, 1], thick: [0.12, 0.42], relief: [-0.7, 1.2],
} satisfies Record<string, [number, number]>;
export type Gene = keyof typeof GENES;
/** `colours` are three: hue, saturation, lightness. */
export type Genome = Record<Gene, number> & { seed: number; form: Form; colours: [number, number, number][] };

function anyForm(c: Chance, depth: number): Form {
  const names = Object.keys(FORMS).filter((k) => depth || !FORMS[k]!.inside);
  const name = names[Math.floor(c() * names.length)]!;
  const { ranges, inside: many } = FORMS[name]!;
  return [name, ...ranges.map(([a, b]) => a + c() * (b - a)), ...Array.from({ length: many }, () => anyForm(c, depth - 1))];
}

/** A child: some of its genes moved, and now and then a part of its form is another one. */
export function varied(g: Genome, seed: number, often: number): Genome {
  const c = chance(seed * 101 + 17);
  const bell = (): number => (c() + c() + c() - 1.5) / 1.5;
  const near = (v: number, [a, b]: readonly [number, number], far: number): number => clamp(v + bell() * (b - a) * far, a, b);
  const child: Genome = { ...g, seed };
  for (const [k, range] of Object.entries(GENES) as [Gene, [number, number]][]) if (c() < often) child[k] = near(g[k], range, 0.5);
  child.relax = Math.round(child.relax);
  const walk = (f: Form, depth: number): Form => {
    const { ranges } = FORMS[f[0]]!;
    const same: Form = [f[0], ...numbers(f).map((v, k) => (c() < 0.5 ? near(v, ranges[k]!, 0.35) : v)), ...inside(f).map((o) => walk(o, depth - 1))];
    if (c() < 0.12 && depth > 0) return ['twist', bell() * 2.5, same];
    return c() < 0.06 ? anyForm(c, 1) : same;
  };
  child.form = walk(g.form, 2);
  child.colours = g.colours.map(([h, s, l]) => [(h + bell() * 0.12 + 1) % 1, clamp(s + bell() * 0.2, 0.05, 0.85), clamp(l + bell() * 0.15, 0.3, 0.85)]);
  return child;
}
