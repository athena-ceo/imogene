// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Reads a garden, one image a line (its place on the island | its name | its formula), into what the island draws from:
// node tools/world/garden.mjs [garden.txt]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read } from '../genome.mjs';

const file = process.argv[2] ?? fileURLToPath(new URL('garden.txt', import.meta.url));
const lines = readFileSync(file, 'utf8').trim().split('\n').map((l) => l.split('|').map((s) => s.trim()));
const trees = read(lines.map((l) => l[2]));
const garden = Object.fromEntries(lines.map(([role, name, formula], i) => [role, { name, formula, tree: trees[i] }]));
writeFileSync(fileURLToPath(new URL('../../src/world/garden.json', import.meta.url)), `${JSON.stringify(garden)}\n`);
console.log(`${lines.length} images`);
