// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { chance } from '../src/creatures/exact';
import born from '../src/creatures/founders.json';
import { type Creature, genesOf, make, mate, mutate, same, unlike, written } from '../src/creatures/genes';
import { grow } from '../src/creatures/growth';
import { DECIDES, decided, seatOf, settled, spread } from '../src/creatures/rules';
import { read, short } from '../src/creatures/spoken';
import { type Growing, grows, inEnglish, inFrench, type Ruling, rulings } from '../src/growing';
import { isCall, long, type Thought } from '../src/thought';

const founder = (name: string): Creature => structuredClone((born as unknown as { name: string; creature: Creature }[]).find((f) => f.name === name)!.creature);
const ROW = { rows: 6, around: 1 };
const LEGS = { rows: 5, around: 2 };
const ARMS: Thought = ['if', ['>', 'along', 0.3], 1, 1.9];
/** How long each limb of a creature is, by the order they grow in. */
const lengths = (k: Creature): number[] => {
  const { rings, points } = grow(k);
  const at = (r: number): number[] => [0, 1, 2].map((d) => [0, 3, 6, 9].reduce((s, c) => s + points[r * 12 + c + d]!, 0) / 4);
  const all: number[] = [];
  rings.forEach((r, i) => void (r.before >= 0 && (all[r.limb] = (all[r.limb] ?? 0) + Math.hypot(...at(i).map((v, d) => v - at(r.before)[d]!)))));
  return all;
};

describe('a rule', () => {
  test('makes some of a row longer than others', () => {
    const k = founder('Sail');
    const before = lengths(k).slice(1, 7); // its six spines
    k.trunk.limbs[0]!.rules = { length: ['if', ['>', 'odd', 0.5], 0.5, 1.5] };
    lengths(k).slice(1, 7).forEach((l, i) => expect(l / before[i]!).toBeCloseTo(i % 2 ? 0.5 : 1.5, 1));
  });

  test('shapes a trunk along its length', () => {
    const k = founder('Prowler');
    const before = grow(k).rings;
    const n = grow(k).trunk;
    k.outline = ['if', ['>', 'along', 0.5], 0.6, 1.3];
    const after = grow(k).rings;
    expect(after[1]!.w / before[1]!.w).toBeCloseTo(1.3, 1);
    expect(after[n - 1]!.w / before[n - 1]!.w).toBeCloseTo(0.6, 1);
  });

  test('is the same for the two of a pair, and stays in bounds', () => {
    expect(seatOf(LEGS, 3, 0)).toEqual(seatOf(LEGS, 3, 1));
    expect(seatOf({ rows: 1, around: 5 }, 0, 3)).toEqual({ along: 0, around: 0.6, odd: 1 });
    expect(decided('length', 4, seatOf(LEGS, 0, 0))).toBe(DECIDES.length[1]);
  });

  test('is none when it is no formula, or changes nothing', () => {
    expect(settled('raise', ARMS, LEGS)).toEqual(ARMS);
    for (const wrong of ['danger', ['if', 1, 1, 2], ['add', 1], ['run', 1, 2], ['>', 'along', 0.5], ['constructor', 1], null, { a: 1 }, Number.NaN, 1.7, ['mul', 'around', 2], ['wave', 'odd']]) expect(settled('raise', wrong, LEGS)).toBeUndefined();
    let deep: unknown = 'along';
    for (let i = 0; i < 2000; i++) deep = ['mul', deep, 1];
    expect(settled('raise', deep, LEGS)).toBeUndefined();
    const k = founder('Antler');
    k.trunk.limbs[1]!.rules = { length: ARMS }; // two legs alone are no row
    expect(make.settle(k).trunk.limbs[1]!.rules).toBeUndefined();
  });
});

describe('from parent to child', () => {
  test('rules begin, change, spread and are lost, and always say something', () => {
    const c = chance(21);
    let [begun, changed, lost] = [0, 0, 0];
    for (const name of ['Hundred', 'Sail', 'Reverie', 'Prowler']) {
      let k = founder(name);
      for (let i = 0; i < 300; i++) {
        const child = mutate(k, c, 20, 0.8);
        const [a, b] = [k, child].map((x) => (x.outline === undefined ? null : JSON.stringify(x.outline)));
        if (!a && b) begun++;
        else if (a && !b) lost++;
        else if (a !== b) changed++;
        for (const { what, rule, site } of rulings(child)) {
          expect(long(rule)).toBeLessThanOrEqual(15);
          expect(spread(what, rule, site)).toBeGreaterThan(0);
        }
        k = child;
      }
    }
    for (const n of [begun, changed, lost]) expect(n).toBeGreaterThan(5);
  });

  test('a body that is kept keeps its rules, and one of two parents gives them', () => {
    const [a, b] = [founder('Hundred'), founder('Hundred')];
    a.trunk.limbs[0]!.rules = { raise: ARMS };
    a.outline = ['add', 0.65, ['mul', 0.8, 'along']];
    const c = chance(3);
    const kept = mutate(a, c, 20, 1, 'kept');
    expect([kept.trunk.limbs[0]!.rules, kept.outline]).toEqual([a.trunk.limbs[0]!.rules, a.outline]);
    const young = Array.from({ length: 60 }, () => mate(b, a, c));
    for (const has of [(k: Creature) => !!k.trunk.limbs[0]!.rules, (k: Creature) => k.outline !== undefined]) {
      expect(young.some(has)).toBe(true);
      expect(young.every(has)).toBe(false);
    }
    expect(unlike(a, b)).toBeGreaterThan(0.3);
  });

  test('they are written, sent to Claude and read again', () => {
    const k = founder('Hundred');
    k.trunk.limbs[0]!.rules = { raise: ARMS };
    k.outline = ['add', 0.65, ['mul', 0.8, ['wave', ['mul', 'along', 2]]]];
    expect(written(k)).toContain('(rule raise (if (> along 0.3) 1 1.9))');
    expect(written(k)).toContain('(outline (add 0.65 (mul 0.8 (wave (mul along 2)))))');
    const back = read(JSON.parse(JSON.stringify(short(genesOf(k)))), k.skin);
    expect(same(genesOf(back), genesOf(k))).toBe(true);
    expect(read({ trunk: { limbs: [{ rows: 4, rules: { raise: 'nonsense', length: ['if', ['>', 'odd', 0.5], 1, 2] }, part: {} }] } }, 0).trunk.limbs[0]!.rules).toEqual({ length: ['if', ['>', 'odd', 0.5], 1, 2] });
  });
});

test('a trunk’s rule is read beside the trunk or inside it', () => {
  const outline: Thought = ['add', 0.65, ['mul', 0.8, 'along']];
  expect(read({ trunk: { length: 1.5 }, outline }, 0).outline).toEqual(outline);
  expect(read({ trunk: { length: 1.5, outline } }, 0).outline).toEqual(outline);
  expect(read({ trunk: { length: 1.5, outline: 'danger' } }, 0).outline).toBeUndefined();
});

describe('in words', () => {
  const told = (what: Ruling['what'], rule: Thought, say: Growing = inEnglish, whose: Ruling['whose'] = 'leg'): string => grows({ whose, what, rule, site: what === 'trunk' ? null : ROW }, say);
  test('where one sits comes first, and what it is like last', () => {
    expect(told('raise', ARMS)).toBe('If a leg is more than 30% of the way back, it grows as high as usual; otherwise, it grows 57° higher than usual.');
    expect(told('length', ['if', ['>', 'odd', 0.5], 0.5, 1.8], inEnglish, 'spine')).toBe('If a spine is the second, the fourth and so on, it has 0.5 times its usual length; otherwise, it has 1.8 times its usual length.');
    expect(told('trunk', ['add', 0.65, ['mul', 0.8, ['wave', ['mul', 'along', 2]]]], inEnglish, 'trunk')).toBe('From front to back, this comes round twice: it has 0.65 times its usual thickness, then it has 1.45 times its usual thickness, and back again.');
    expect(told('length', ['add', 0.7, ['mul', 0.7, 'along']], inFrench)).toBe('Si une patte est tout à l’avant, sa longueur est 0,7 fois celle d’habitude ; elle change ensuite peu à peu, et tout à l’arrière, sa longueur est 1,4 fois celle d’habitude.');
    expect(told('length', ['add', 0.45, ['mul', 1.2, ['wave', 'along']]], inEnglish, 'spine')).toBe('In front, it has 0.45 times its usual length; in the middle, it has 1.65 times its usual length; at the back, it has 0.45 times its usual length.');
    expect(told('thick', ['max', ['less', 1, 'along'], 'along'], inFrench)).toBe('À l’avant, son épaisseur est comme d’habitude ; au milieu, son épaisseur est 0,5 fois celle d’habitude ; à l’arrière, son épaisseur est comme d’habitude.');
    expect(told('thick', ['mul', 'along', ['wave', ['mul', 'along', 2]]])).toBe('Take its place from front to back times the wave of its place from front to back times 2: that sets its thickness.');
  });

  test('legs are told from spines and from the trunk', () => {
    const k = founder('Halberd');
    k.trunk.limbs[0]!.rules = { length: ARMS };
    k.trunk.limbs[1]!.rules = { thick: ARMS };
    k.outline = ARMS;
    expect(rulings(k).map((r) => r.whose)).toEqual(['trunk', 'spine', 'leg']);
  });

  test.each([['English', inEnglish], ['French', inFrench]] as const)('whatever evolves can be told in %s', (_, say) => {
    const c = chance(8);
    const words = new Set<string>();
    const walk = (t: Thought): void => void (isCall(t) ? (words.add(t[0]), (t.slice(1) as Thought[]).forEach(walk)) : words.add(typeof t === 'string' ? t : 'number'));
    for (const name of ['Bell', 'Hundred', 'Sail', 'Prowler']) {
      let k = founder(name);
      for (let i = 0; i < 400; i++) {
        k = mutate(k, c, 20, 1);
        for (const r of rulings(k)) {
          walk(r.rule);
          for (const s of [say.title[r.what](r.whose), grows(r, say)]) {
            expect(s).toMatch(/^\p{Lu}/u);
            expect(s).not.toMatch(/undefined|NaN|\bde (le|les|il)\b|\b(que|si) il\b/i);
          }
        }
      }
    }
    for (const w of ['along', 'around', 'odd', 'wave', 'if', '>', 'not', 'number']) expect(words).toContain(w);
  });
});
