// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One island lived twice, with reefs and without, for the trials of the living reefs.
import { census, living } from '../../src/ecosystem/census';
import { ashore, survey } from '../../src/ecosystem/country';
import { Ecosystem } from '../../src/ecosystem/ecosystem';
import { drifted, opening } from '../../src/ecosystem/reefs';
import founders from '../../src/creatures/founders.json';
import { type Creature, livesIn } from '../../src/creatures/genes';
import { grow } from '../../src/creatures/growth';
import { traits } from '../../src/ecosystem/near/bodies';
import { chance } from '../../src/world/land';
import { isle } from '../../src/world/isle';
export function island(seed: number, reefs: boolean, laws = {}): Ecosystem {
  const { land } = isle({ seed: seed * 7919 });
  const country = survey({ height: (x, z) => land.height(x, z), slope: (x, z) => land.slope(x, z), blocked: () => false });
  const c = chance(seed);
  const bodies = founders.filter((f) => livesIn(f.creature as unknown as Creature) === 'land').map((f) => grow(f.creature as unknown as Creature));
  const some = (hunts: boolean): number[] => traits(bodies.splice(Math.floor(c() * bodies.length), 1)[0]!, { coat: 0.12 + 0.76 * c(), coarse: c(), strong: c() }, hunts);
  const { x, z } = land.plan.sites.landing;
  const landings = Array.from({ length: 6 }, (_, line) => { const genes = some(line < 1); return { at: line < 1 ? 2500 : 1, line: line + 1, genes, ...ashore(country, genes, { x: x + 88, y: z + 88 }), many: 16 }; });
  return new Ecosystem(seed, country, landings, laws, reefs ? drifted(seed, country) : []);
}
const [from, to, steps, laws] = [Number(process.argv[2]), Number(process.argv[3]), Number(process.argv[4]), JSON.parse(process.argv[5] ?? '{}')];
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const f = (v: number): number => Math.round(v * 100) / 100;
if (steps) for (let seed = from; seed < to; seed++) for (const reefs of (process.argv[6] ? [true] : [false, true])) {
  const e = island(seed, reefs, laws), start = performance.now();
  const h: number[] = [], g: number[] = [], small: number[] = [], alive: number[] = [], ruins: number[] = [], lodgers: number[] = [];
  let first = 0, most = 0;
  const fell = new Float64Array(e.ground.soil.length); // where animals died
  const hm: number[] = [];
  for (let k = 1; k <= steps; k++) {
    e.step();
    if (k > steps * 0.4) for (const v of e.events) if (v.what === 'death') fell[e.ground.at(v.animal.x, v.animal.y)]!++;
    if (k === 1500) first = e.total();
    if (k % 250) continue;
    const n = census(e).count; h.push(n.hunters); g.push(n.grazers);
    small.push(mean(e.animals.filter((a) => living(a) === 'grazers').map((a) => a.mass)));
    hm.push(mean(e.animals.filter((a) => living(a) === 'hunters').map((a) => a.mass)));
    const all = e.reefs.all; alive.push(all.filter((x) => !x.died).length); ruins.push(all.filter((x) => x.died).length); most = Math.max(most, all.length);
    lodgers.push(mean(e.animals.map((a) => Number(e.reefs.shelters(e.ground.at(a.x, a.y), a.mass)))));
  }
  const late = <T>(v: T[]): T[] => v.slice(Math.floor(v.length * 0.6)), L = e.reefs.living();
  const near = (x: number, y: number): number => { let n = 0; for (const k of e.ground.cells) if (fell[k] && Math.hypot((k % 176) + 0.5 - x, Math.floor(k / 176) + 0.5 - y) < 6) n += fell[k]!; return n; };
  const at = mean(L.map((r) => near(r.x, r.y))), any = mean(e.ground.cells.filter((_, i) => i % 97 === 0).map((k) => near((k % 176) + 0.5, Math.floor(k / 176) + 0.5)));
  const sum = (w: 'dead' | 'guests'): number => L.reduce((n, r) => n + r[w], 0);
  console.log(JSON.stringify({ hm: f(mean(late(hm))), graves: f(at / any), deadshare: f(sum('dead') / (sum('dead') + sum('guests'))), seed, reefs, land: e.ground.cells.length, hunters: f(mean(late(h))), last: h.at(-1), since: (h.findLastIndex((v) => v > 0) + 1) * 250, grazers: f(mean(late(g))), mass: f(mean(late(small))), kills: e.kills, alive: f(mean(late(alive))), ruins: f(mean(late(ruins))), in: f(mean(late(lodgers))), firsts: L.filter((x) => !x.parent && x.born === 1500).length, brought: L.filter((x) => x.line[0]! > 6).length, rm: f(mean(L.map((x) => x.mass))), open: f(mean(L.map((x) => opening(x.genes)))), gen: f(mean(L.map((x) => x.generation))), share: f(e.reefs.total() / e.total()), reefgenes: [0, 1, 2, 3, 4].map((i) => f(mean(L.map((x) => x.genes[i]!)))), ms: f((performance.now() - start) / steps) }));
}
