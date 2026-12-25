// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Reads the images creatures wear in skins.txt, and writes them as trees: node tools/creatures/skins.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { read } from '../genome.mjs';

const lines = readFileSync(new URL('skins.txt', import.meta.url), 'utf8').trim().split('\n').map((l) => l.split(' | '));
const trees = read(lines.map(([, formula]) => formula));
writeFileSync(new URL('../../src/creatures/skins.json', import.meta.url), JSON.stringify(lines.map(([name, formula], i) => ({ name, formula, tree: trees[i] }))));
