// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Reads the images of an island where nobody's own grow yet, one a line (its place, its name, its formula), into what is drawn:
// node tools/world/garden.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { read } from '../genome.mjs';

const lines = readFileSync(new URL('garden.txt', import.meta.url), 'utf8').trim().split('\n').map((l) => l.split('|').map((s) => s.trim()));
const trees = read(lines.map((l) => l[2]));
const garden = Object.fromEntries(lines.map(([role, , formula], i) => [role, { formula, tree: trees[i] }]));
writeFileSync(new URL('../../src/world/garden.json', import.meta.url), `${JSON.stringify(garden)}\n`);
console.log(`${lines.length} images`);
