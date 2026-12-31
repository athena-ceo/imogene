// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Teaches one of the first bodies to move, and keeps it: node tools/creatures/raise.mjs ribbon [--seed 1] [--seconds 45]
// Its body is drawn in founders.ts; only its movement evolves. Several can be taught at once, each written at its end, if it does better than
// the one there with the same body.
// With --winding it may only wind from side to side, as a snake does, in as many waves as it was drawn with, and not hop or stretch.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { winding: { type: 'boolean', default: false }, seed: { type: 'string', default: '1' }, seconds: { type: 'string', default: '45' } } });
const [plan] = positionals;
const server = await createServer({ root: fileURLToPath(new URL('../..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error' });
const { FIRST } = await server.ssrLoadModule('/src/creatures/founders.ts');
const { evolve, judge } = await server.ssrLoadModule('/src/creatures/trial.ts');
if (!FIRST[plan]) throw new Error(`One of: ${Object.keys(FIRST).join(', ')}`);
const winds = (p) => !p.lift && !p.reach && !p.squeeze && p.limbs.every((l) => winds(l.part));
const from = performance.now();
let best;
for (const kept of evolve(Number(values.seed), 1, 50, 200, (k) => !values.winding || (winds(k.trunk) && k.trunk.waves >= FIRST[plan].trunk.waves), FIRST[plan], 'kept')) {
  best = kept[0];
  if (performance.now() - from > Number(values.seconds) * 1000) break;
}
const file = new URL('../../src/creatures/founders.json', import.meta.url);
const all = JSON.parse(readFileSync(file, 'utf8'));
const name = plan[0].toUpperCase() + plan.slice(1);
const at = all.findIndex((k) => k.name === name);
const shape = (k) => JSON.stringify(k.trunk, (n, v) => (['sway', 'lift', 'squeeze', 'reach', 'waves', 'turn', 'apart', 'follow', 'against'].includes(n) ? 0 : v));
const better = at < 0 || shape(all[at].creature) !== shape(best.creature) || judge(all[at].creature).able < best.able;
if (better) all.splice(at < 0 ? all.length : at, at < 0 ? 0 : 1, { name, creature: best.creature });
writeFileSync(file, `${JSON.stringify(all)}\n`);
console.log(`${name}: worth ${best.able.toFixed(2)}${better ? '' : ', no better than before'}`);
await server.close();
