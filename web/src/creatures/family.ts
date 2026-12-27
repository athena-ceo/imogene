// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A family of creatures as a tree: who belongs to it, and where each one stands. Nothing here draws.

/** Parents are keys of others. */
export type Kin = { key: string; parents: readonly string[] };
/** The generation, from 0 for the first ones, and a place across it, in steps: no two of a generation are nearer than 1. */
export type Stand = { generation: number; across: number };

/** Everyone tied to one of them by descent, in the order given. */
export function family<K extends Kin>(key: string, all: readonly K[]): K[] {
  const ties = new Map(all.map((k) => [k.key, new Set<string>()]));
  for (const k of all) for (const p of k.parents) if (ties.has(p)) ties.get(k.key)!.add(p), ties.get(p)!.add(k.key);
  const found = new Set(ties.has(key) ? [key] : []);
  for (const k of found) for (const other of ties.get(k)!) found.add(other);
  return all.filter((k) => found.has(k.key));
}

/** One and all of its ancestors. */
export function line<K extends Kin>(key: string, all: readonly K[]): Set<string> {
  const found = new Set([key]);
  for (const k of found) for (const p of all.find((x) => x.key === k)?.parents ?? []) found.add(p);
  return found;
}

/** Who sits where in a family portrait. */
export type Rows<T> = { grand: T[]; parents: T[]; young: T[] };
export const MOST = { grand: 4, young: 6 } as const;

/** The portrait of a family, around one of them: with the other parent of most of its young, or else, if it has none, with
 * its parents, its brothers and its sisters. Nobody sits twice. Nothing if there is nobody to sit with. */
export function sitters<K extends Kin>(key: string, all: readonly K[]): Rows<K> | null {
  const by = new Map(all.map((k) => [k.key, k]));
  const known = (keys: readonly string[]): K[] => [...new Set(keys)].flatMap((k) => by.get(k) ?? []);
  const one = by.get(key);
  if (!one) return null;
  const born = all.filter((k) => k.parents.includes(key));
  const times = new Map<string, number>();
  for (const { parents } of born) for (const p of parents) if (p !== key && by.has(p)) times.set(p, (times.get(p) ?? 0) + 1);
  const [other] = [...times].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const parents = born.length ? known([key, ...(other ? [other] : [])]) : known(one.parents);
  if (!parents.length) return null;
  const seated = new Set(parents.map((k) => k.key));
  // the young of the one it is about, or its brothers and sisters; those of both parents come first, then the latest
  const both = (k: K): number => (born.length && !born.includes(k) ? 0 : parents.filter((p) => k.parents.includes(p.key)).length);
  const young = all
    .map((k, i) => ({ k, first: k === one ? Infinity : both(k), i }))
    .filter(({ k, first }) => first && !seated.has(k.key))
    .sort((a, b) => b.first - a.first || b.i - a.i)
    .slice(0, MOST.young)
    .sort((a, b) => a.i - b.i)
    .map(({ k }) => k);
  if (!young.length) return null;
  for (const k of young) seated.add(k.key);
  const grand = known(parents.flatMap((p) => p.parents)).filter((k) => !seated.has(k.key));
  return { grand: grand.slice(0, MOST.grand), parents, young };
}

const middle = (of: number[]): number => of.reduce((a, b) => a + b, 0) / of.length;

/** From a parent to its young, by way of a free place in each generation between them. */
export type Stem = { from: string; to: string; way: Stand[] };

/** Every generation after the one before it: parents near the middle of their young, brothers and sisters together. */
export function stand(all: readonly Kin[]): { stands: Map<string, Stand>; stems: Stem[]; generations: number; wide: number } {
  const by = new Map(all.map((k) => [k.key, k]));
  const above = (k: Kin): string[] => k.parents.filter((p) => by.has(p));
  const depths = new Map<string, number>();
  const depth = (k: Kin): number => {
    if (!depths.has(k.key)) depths.set(k.key, Math.max(-1, ...above(k).map((p) => depth(by.get(p)!))) + 1);
    return depths.get(k.key)!;
  };
  // where a stem passes a generation, it takes a place there, as one of them would
  type Step = { key: string; above: string[]; below: string[] };
  const steps = new Map<string, Step>();
  const rows: Step[][] = [];
  const add = (key: string, generation: number): void => {
    const step = { key, above: [], below: [] };
    steps.set(key, step);
    (rows[generation] ??= []).push(step);
  };
  for (const k of all) add(k.key, depth(k));
  const ways = all.flatMap((k) =>
    above(k).map((p) => {
      const first = depth(by.get(p)!) + 1;
      const between = Array.from({ length: depth(k) - first }, (_, i) => ({ key: `${p} ${k.key} ${i}`, generation: first + i }));
      for (const b of between) add(b.key, b.generation);
      const keys = [p, ...between.map((b) => b.key), k.key];
      keys.slice(1).forEach((key, i) => (steps.get(key)!.above.push(keys[i]!), steps.get(keys[i]!)!.below.push(key)));
      return { from: p, to: k.key, between };
    }),
  );

  const at = new Map<string, number>();
  /** As near as can be to where each wishes to be, in that order, or in the one they are already in. */
  const settle = (row: Step[], wish: (k: Step) => number, again = false): void => {
    const wishes = new Map(row.map((k) => [k.key, wish(k)]));
    const now = again ? new Map(at) : wishes;
    const order = row.toSorted((a, b) => now.get(a.key)! - now.get(b.key)!);
    let last = -Infinity;
    for (const k of order) at.set(k.key, (last = Math.max(last + 1, wishes.get(k.key)!)));
    const off = middle(row.map((k) => at.get(k.key)! - wishes.get(k.key)!));
    for (const k of row) at.set(k.key, at.get(k.key)! - off);
  };
  const where = (keys: string[]): number => middle(keys.map((key) => at.get(key)!));
  rows.forEach((row, g) => {
    settle(row, (k) => {
      if (!g) return row.indexOf(k);
      const litter = row.filter((x) => x.above.join() === k.above.join());
      return where(k.above) + litter.indexOf(k) - (litter.length - 1) / 2;
    });
  });
  // parents then move to the middle of their young, and none passes another: stems would cross
  for (const row of rows.toReversed().slice(1)) settle(row, (k) => (k.below.length ? where(k.below) : at.get(k.key)!), true);
  const least = Math.min(...at.values());
  const place = (key: string, generation: number): Stand => ({ generation, across: at.get(key)! - least });
  return {
    stands: new Map(all.map((k) => [k.key, place(k.key, depth(k))])),
    stems: ways.map(({ from, to, between }) => ({ from, to, way: between.map((b) => place(b.key, b.generation)) })),
    generations: rows.length,
    wide: Math.max(...at.values()) - least + 1,
  };
}
