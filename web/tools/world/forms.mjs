// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Reads the forms that wild images are made from, one a line (what it suits, its formula), into what is drawn. Red, lime and
// blue stand for the three colours that a climate gives: node tools/world/forms.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { read } from '../genome.mjs';

const lines = readFileSync(new URL('forms.txt', import.meta.url), 'utf8').trim().split('\n').map((l) => l.split('|').map((s) => s.trim()));
const trees = read(lines.map((l) => l[1]));
const forms = {};
lines.forEach(([kind], i) => (forms[kind] ??= []).push(trees[i]));
writeFileSync(new URL('../../src/world/forms.json', import.meta.url), `${JSON.stringify(forms)}\n`);
console.log(`${lines.length} forms`);
