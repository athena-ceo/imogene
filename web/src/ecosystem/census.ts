// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What can be said of the island at one moment. It only looks.
import type { Animal, Ecosystem } from './ecosystem';
import { G } from './genes';

/** By what they live on. The line is ours, drawn to count them: the animals know nothing of it. */
export const LIVINGS = ['grazers', 'both', 'hunters'] as const;
export type Living = (typeof LIVINGS)[number];
export const living = (a: Pick<Animal, 'genes'>): Living => (a.genes[G.diet]! < 0.35 ? 'grazers' : a.genes[G.diet]! < 0.65 ? 'both' : 'hunters');

export type Census = { generation: number; count: Record<Living, number>; /** How many descend from each landing's creature. */ lines: Record<number, number> };

export function census({ animals }: Ecosystem): Census {
  const count = { grazers: 0, both: 0, hunters: 0 };
  const lines: Record<number, number> = {};
  let generation = 0;
  for (const a of animals) {
    count[living(a)]++;
    lines[a.line] = (lines[a.line] ?? 0) + 1;
    generation += a.generation;
  }
  return { generation: animals.length ? generation / animals.length : 0, count, lines };
}
