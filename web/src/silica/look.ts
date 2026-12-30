// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How a living reef looks: a skeleton whose genes come down from the first of its line, a little changed at each birth, and
// on which one can read how it lives. Its mesh shows whom it lets in, and its spines how far it draws the dead.
import { R } from '../ecosystem/reefs';
import { type Genome, varied } from './genome';

const plain = {
  relax: 8, grade: 0, feed: 0.04, spots: 0.4, grain: 0.6, guide: 0.5, swirl: 0, climb: 0, wander: 0.2, scent: 0.2, nerve: -1, silica: 4, food: 3, stout: 1.6, curl: 0, blades: 0, uneven: 0.2, round: 0.7, relief: 0,
  tiles: 200, hole: 0.7, thick: 0.2, spines: 0.2, reach: 2, length: 0.4, // those that how it lives decides
};
/** The first of each line, as different as we could make them. */
const FIRST: (Pick<Genome, 'form' | 'colours'> & Partial<Genome>)[] = [
  { form: ['egg', 0.95, 0.9], colours: [[0.09, 0.55, 0.78], [0.05, 0.6, 0.6], [0.02, 0.75, 0.62]] },
  { form: ['tower', 3, 0.75, 0.4], grade: 0.3, colours: [[0.5, 0.4, 0.68], [0.5, 0.4, 0.5], [0.09, 0.7, 0.72]] },
  { form: ['chambers', 18, 1.11, 0.55, 0.25], uneven: 0.6, colours: [[0.95, 0.5, 0.74], [0.95, 0.4, 0.5], [0.1, 0.7, 0.78]] },
  { form: ['join', 0.3, ['egg', 0.55, 1.3], ['round', 5, ['rod', 0.95, 0.27]]], colours: [[0.13, 0.6, 0.74], [0.1, 0.5, 0.5], [0.98, 0.65, 0.62]] },
  { form: ['wave', 0.12, 4.2, ['egg', 0.9, 0.75]], relief: 0.8, colours: [[0.42, 0.35, 0.68], [0.4, 0.4, 0.5], [0.15, 0.65, 0.72]] },
  { form: ['tip', 1.35, ['ring', 0.68, 0.3]], colours: [[0.76, 0.35, 0.74], [0.8, 0.4, 0.5], [0.06, 0.7, 0.72]] },
];
const known = new Map<string, Genome>();

/** `line` is everyone it comes from, from the first to itself. */
export function lookOf(line: readonly number[], genes: readonly number[]): Genome {
  const down = (n: number): Genome => {
    const key = line.slice(0, n).join();
    let found = known.get(key);
    if (!found) {
      found = n === 1 ? { ...plain, seed: line[0]!, ...FIRST[(line[0]! - 1) % FIRST.length]! } : varied(down(n - 1), line[n - 1]!, 0.25);
      known.set(key, found);
    }
    return found;
  };
  const inherited = down(line.length);
  const [mesh, reach] = [genes[R.mesh]!, genes[R.reach]!];
  return {
    ...inherited, form: ['open', -0.3, inherited.form],
    tiles: Math.round(300 - 200 * mesh), // few enough for many to stand on one island
    hole: 0.62 + 0.22 * mesh, thick: 0.24 - 0.06 * mesh, spines: 0.08 + 0.3 * reach, reach: 2, length: 0.1 + 0.55 * reach,
  };
}
