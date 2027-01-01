// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One history of an island, without drawing it, and what is worth knowing of it. Used by trials.mjs, in a thread of its own.
import { parentPort, workerData } from 'node:worker_threads';
import { type Census, census } from '../../src/ecosystem/census';
import { ashore, survey } from '../../src/ecosystem/country';
import { Ecosystem } from '../../src/ecosystem/ecosystem';
import type { Laws } from '../../src/ecosystem/laws';
import founders from '../../src/creatures/founders.json';
import { type Creature, livesIn } from '../../src/creatures/genes';
import { grow } from '../../src/creatures/growth';
import { traits } from '../../src/ecosystem/near/bodies';
import { chance } from '../../src/world/land';
import { isle } from '../../src/world/isle';

type Run = { arm: string; seed: number; steps: number; lines: number; hunters: number; laws: Partial<Laws>; later: number };
const { arm, seed, steps, lines, hunters, laws, later } = workerData as Run;
const EACH = 250;
const { land } = isle({ seed: seed * 7919 });
const country = survey({ height: (x, z) => land.height(x, z), slope: (x, z) => land.slope(x, z), blocked: () => false });
const c = chance(seed);
/** Creatures of the menagerie, each in some skin. */
const bodies = founders.filter((f) => livesIn(f.creature as unknown as Creature) === 'land').map((f) => grow(f.creature as unknown as Creature));
const some = (hunts: boolean): number[] => traits(bodies.splice(Math.floor(c() * bodies.length), 1)[0]!, { coat: 0.12 + 0.76 * c(), coarse: c(), strong: c() }, hunts);
const { x, z } = land.plan.sites.landing;
const landings = Array.from({ length: lines }, (_, line) => {
  const genes = some(line < hunters);
  return { at: line < hunters ? later : 1, line: line + 1, genes, ...ashore(country, genes, { x: x + 88, y: z + 88 }), many: 16 };
});
const e = new Ecosystem(seed, country, landings, laws);
const all: (Census & { tick: number; kinds: number; settled: number })[] = [];
const began = performance.now();
for (let k = 1; k <= steps; k++) {
  e.step();
  if (k % EACH) continue;
  const n = new Map<number, number>();
  for (const a of e.animals) n.set(a.kind, (n.get(a.kind) ?? 0) + 1);
  all.push({ tick: k, ...census(e), kinds: n.size, settled: [...n.values()].filter((v) => v >= 8).length });
}
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const late = all.slice(Math.floor(all.length * 0.7));
const settled = all.findIndex((_, k) => k + 8 < all.length && all.slice(k, k + 8).every((x) => x.count.hunters >= 10));
parentPort!.postMessage({
  arm, seed, land: e.ground.cells.length, ms: (performance.now() - began) / steps,
  settled: settled < 0 ? null : all[settled]!.tick, held: settled < 0 ? null : mean(all.slice(settled).map((x) => Number(x.count.hunters >= 10))),
  grazers: mean(late.map((x) => x.count.grazers)), hunters: mean(late.map((x) => x.count.hunters)), fewest: Math.min(...all.slice(8).map((x) => x.count.grazers)),
  generation: all.at(-1)!.generation, kinds: Math.max(...all.map((x) => x.kinds)), large: mean(late.map((x) => x.settled)), remembered: e.kinds.size,
  hues: [0, 0.35, 0.65].map((from, i) => Math.round((100 * e.ground.cells.filter((k) => e.ground.hue[k]! >= from && e.ground.hue[k]! < [0.35, 0.65, 2][i]!).length) / e.ground.cells.length)).join('/'),
  quarter: Object.keys(all[Math.floor(all.length / 4)]!.lines).length, lines: Object.keys(all.at(-1)!.lines).length, by: Object.entries(all.at(-1)!.lines).map(([l, n]) => (Number(l) <= hunters ? '*' : '') + n).join(' '),
});
