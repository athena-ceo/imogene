// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Asks the genetic engine for images, for tools and tests.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const python = fileURLToPath(new URL('../../genome/.venv/bin/python', import.meta.url));

/** @returns {{ text: string, tree: any }[]} */
export const breed = (count, seed, more = []) =>
  JSON.parse(execFileSync(python, ['-m', 'imogene_genome', '--count', String(count), '--seed', String(seed), ...more], { maxBuffer: 1e9 })).images;

/** Expressions as text, read by the genetic engine into trees. */
export const read = (texts) =>
  JSON.parse(
    execFileSync(python, ['-c', 'import json,sys;from imogene_genome import read,tree;print(json.dumps([tree(read(t)) for t in json.load(sys.stdin)]))'], {
      input: JSON.stringify(texts),
    }),
  );

/** Expressions as text, with where each part stands in it. */
export const readings = (texts) =>
  JSON.parse(
    execFileSync(
      python,
      ['-c', 'import json,sys;from imogene_genome import parse,tree;print(json.dumps([{"text":t,"tree":tree(r.node),"places":{".".join(map(str,p)):at for p,at in r.places.items()}} for t in json.load(sys.stdin) for r in [parse(t)]]))'],
      { input: JSON.stringify(texts), maxBuffer: 1e9 },
    ),
  );

/** @returns {string[]} The code of everything that can be wrong with an expression. */
export const mistakes = () =>
  JSON.parse(execFileSync(python, ['-c', 'import json;from imogene_genome.language import MISTAKES;print(json.dumps(list(MISTAKES)))']));
