// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Creatures described in words, as far as nothing is drawn: what Claude is told, what it wrote, and learning to walk.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import founders from '../src/creatures/founders.json';
import { type Creature, livesIn, count, genesOf } from '../src/creatures/genes';
import { serve } from '../src/creatures/nursery';
import { read, short } from '../src/creatures/spoken';
import { LANGUAGE } from '../tools/creatures/language';

const file = (path: string): string => readFileSync(new URL(`../../server/${path}`, import.meta.url), 'utf8');
const written = ['dragon', 'heron', 'tortoise'].flatMap((name) => file(`tests/written/${name}.txt`).trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown> & { name: string }));

test('the server tells Claude what the genes are now: run node tools/creatures/tell.mjs after changing them', () => {
  expect(file('app/creatures.txt')).toBe(LANGUAGE);
  expect(LANGUAGE).not.toMatch(/undefined|NaN/);
});

test('a creature as Claude is shown it is read back as it was', () => {
  for (const { creature } of founders as unknown as { creature: Creature }[]) {
    if (livesIn(creature) !== 'land') continue;
    expect(read(short(genesOf(creature)), creature.skin)).toEqual(creature);
  }
});

test('whatever is written is brought within the ranges of the genes', () => {
  const k = read({ pace: 90, mouth: 'wide', trunk: { length: 1e9, radius: 'thick', ribs: 3.4, limbs: [{ rows: 7, around: 10, part: { length: 1 } }, { rows: 7, part: null }, null] } }, 3);
  expect(k).toMatchObject({ pace: 1.5, skin: 3, mouth: { wide: 0.5 }, trunk: { length: 3.2, radius: 0.15, ribs: 3 } });
  expect(k.trunk.limbs).toHaveLength(1);
  expect(count(k.trunk)).toBeLessThanOrEqual(30);
  for (const w of written) expect(count(read(w, 0).trunk)).toBeGreaterThan(8);
});

describe('learning to walk', () => {
  const lesson = (creature: Creature) => serve({ kind: 'lesson', creature, seed: 1 });
  const body = (k: Creature) => JSON.stringify([k.trunk.length, k.trunk.limbs.map((l) => [l.rows, l.around, l.part.length, l.part.radius])]);

  test('one learns, the same each time, and looks as it was described', () => {
    const hush = read(written.find((w) => w.name === 'Hush')!, 2);
    const [once, twice] = [lesson(hush), lesson(hush)];
    expect(once.able).toBeGreaterThan(0.5);
    expect(once.creature).toEqual(twice.creature);
    expect(once.creature.skin).toBe(2);
    expect(body(once.creature)).toBe(body(hush));
  }, 60_000);

  test('one that has learned need not learn again, unless what it knew no longer carries it', () => {
    const hush = read(written.find((w) => w.name === 'Hush')!, 2);
    const once = lesson(hush);
    const again = (learnt: Creature) => serve({ kind: 'lesson', creature: hush, seed: 1, learnt });
    expect(again(once.creature)).toEqual({ ...once, tried: 0 });
    expect(again(read({ trunk: {} }, 0))).toEqual(once);
  }, 60_000);

  test('one with nothing to walk on never does', () => expect(lesson(read({ trunk: {} }, 0)).able).toBe(0));
});
