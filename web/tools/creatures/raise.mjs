// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Teaches one of the first bodies to move, and keeps it: node tools/creatures/raise.mjs ribbon [--seed 1] [--seconds 45]
// Its body is drawn in founders.ts; only its movement evolves. Several can be taught at once, each written at its end.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { seed: { type: 'string', default: '1' }, seconds: { type: 'string', default: '45' } } });
const [plan] = positionals;
const server = await createServer({ root: fileURLToPath(new URL('../..', import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error' });
const { PLANS } = await server.ssrLoadModule('/src/creatures/founders.ts');
const { evolve } = await server.ssrLoadModule('/src/creatures/trial.ts');
if (!PLANS[plan]) throw new Error(`One of: ${Object.keys(PLANS).join(', ')}`);
const from = performance.now();
let best;
for (const kept of evolve(Number(values.seed), 1, 50, 200, () => true, PLANS[plan], 'kept')) {
  best = kept[0];
  if (performance.now() - from > Number(values.seconds) * 1000) break;
}
const file = new URL('../../src/creatures/founders.json', import.meta.url);
const all = JSON.parse(readFileSync(file, 'utf8'));
const name = plan[0].toUpperCase() + plan.slice(1);
const at = all.findIndex((k) => k.name === name);
all.splice(at < 0 ? all.length : at, at < 0 ? 0 : 1, { name, creature: best.creature });
writeFileSync(file, `${JSON.stringify(all)}\n`);
console.log(`${name}: ${best.able.toFixed(2)} times its size in ten seconds`);
await server.close();
