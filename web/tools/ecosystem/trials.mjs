// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Histories of many islands at once, to see that life goes on by itself: node tools/ecosystem/trials.mjs [--steps 14000]
// [--seeds 10] [--lines 6] [--hunters 1] [--later 2500] [--laws '{"hunting":false}']
import { availableParallelism, tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { build } from 'vite';

const said = (name, otherwise) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : otherwise);
const [steps, seeds, lines, hunters, laws, later] = [Number(said('steps', 14000)), Number(said('seeds', 10)), Number(said('lines', 6)), Number(said('hunters', 1)), JSON.parse(said('laws', '{}')), Number(said('later', 2500))];
const out = mkdtempSync(join(tmpdir(), 'imogene-trials-'));
await build({ configFile: false, logLevel: 'error', build: { ssr: 'tools/ecosystem/run.ts', outDir: out, rollupOptions: { output: { entryFileNames: 'run.mjs' } } } });
const jobs = Array.from({ length: seeds }, (_, k) => ({ arm: JSON.stringify(laws), seed: k + 1, steps, lines, hunters, laws, later }));
const found = [];
const one = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift())
    found.push(await new Promise((yes, no) => new Worker(join(out, 'run.mjs'), { workerData: job }).once('message', yes).once('error', no)));
};
await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 4) }, one));
if (process.argv.includes('--short')) {
  const mean = (f) => (found.reduce((a, x) => a + f(x), 0) / found.length).toFixed(2);
  console.log(JSON.stringify(laws), 'hunters settled', found.filter((f) => f.settled).length, 'held', mean((f) => f.held ?? 0), 'grazers', mean((f) => f.grazers), 'hunters', mean((f) => f.hunters), 'fewest', Math.min(...found.map((f) => f.fewest)), 'lines', mean((f) => f.quarter), mean((f) => f.lines), 'kinds', mean((f) => f.large));
} else console.table(found.sort((a, b) => a.seed - b.seed).map(({ arm, ...f }) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 100) / 100 : v]))));
