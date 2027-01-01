// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What animals take from the warm pond, what spreads among them and gets into it, and what all of these are called.
import { describe, expect, test } from 'vitest';
import type { Symbiont } from '../src/api';
import { chance } from '../src/creatures/exact';
import born from '../src/creatures/founders.json';
import { type Creature, livesIn, genesOf, make, mate } from '../src/creatures/genes';
import { behaviours, crested, type Guest, hosting, lineOf, lives, travels } from '../src/creatures/guests';
import { grow } from '../src/creatures/growth';
import { conceive } from '../src/creatures/nursery';
import { HEIGHTS } from '../src/creatures/rules';
import { Ecosystem } from '../src/ecosystem/ecosystem';
import { arriving, bent, BORN_WITH, URGES } from '../src/ecosystem/mind';
import { spreading } from '../src/ecosystem/spreading';
import { choice, course, epithet, inEnglish, inFrench } from '../src/epithets';
import { grows, inEnglish as growing } from '../src/growing';
import { dropping, handedOut, type Known, shareOf, sitterOf, takers } from '../src/symbionts';
import { heard, said, type Thought } from '../src/thought';
import { country, three } from './somewhere';

const founders = born as unknown as { name: string; creature: Creature }[];
const called = (name: string): Creature => founders.find((f) => f.name === name)!.creature;
const land = founders.map((f) => f.creature).filter((c) => livesIn(c as unknown as Creature) === 'land');
const HUMPS: Thought = ['add', 0.4, ['mul', 1.2, ['wave', ['mul', 'along', 3]]]];
const ENDS: Thought = ['max', ['less', 1.6, ['mul', 'along', 1.6]], ['mul', 'along', 1.7]];
const CALM: Thought = ['if', ['>', 'danger', 0.1], 'hurt', 'tired'];
const shape = (rule: Thought): Guest => ({ sort: 'shape', rule });
const rests: Guest = { sort: 'behaviour', urge: 'rest', rule: CALM };
const pattern: Guest = { sort: 'pattern', line: Array.from({ length: HEIGHTS }, (_, k) => Math.round(50 * (1 + Math.sin(k))) / 100) };

describe('an animal that takes something in', () => {
  test('has a crest or a back of that shape, and the one it was stays as it is', () => {
    let backs = 0;
    for (const guest of [shape(HUMPS), shape(ENDS), pattern])
      for (const k of land) {
        const before = JSON.stringify(k);
        const own = hosting(k, guest);
        expect(JSON.stringify(k)).toBe(before);
        if (!own) continue;
        expect(lives(k, guest)).toBe(false);
        expect(lives(own, guest)).toBe(true);
        expect(hosting(own, guest)).toBeNull(); // it has it already
        expect(own.outline !== k.outline).toBe(!crested(k));
        expect([...grow(own).points].every(Number.isFinite)).toBe(true);
        if (!crested(k)) backs++;
      }
    expect(backs).toBeGreaterThan(10);
    expect(land.some((k) => crested(k) && hosting(k, pattern))).toBe(true);
  });

  test('has a behaviour in its mind alone, comes ashore with it, and may hand it on', () => {
    const k = called('Prowler');
    const own = hosting(k, rests)!;
    expect(own.trunk).toEqual(k.trunk);
    expect(behaviours(own.mind)).toEqual([{ urge: 'rest', rule: CALM }]);
    const c = chance(5);
    const young = Array.from({ length: 40 }, () => mate(own, k, c));
    const having = young.filter((y) => lives(y, rests)).length;
    expect(having).toBeGreaterThan(5);
    expect(having).toBeLessThan(35);
    const landing = { ...three()[0]!, mind: own.mind };
    const e = new Ecosystem(3, country, [landing]);
    while (!e.animals.length) e.step();
    expect(e.animals[0]!.mind.urges).toEqual(URGES.map((u, i) => (u === 'rest' ? CALM : BORN_WITH.urges[i])));
  });

  test('is a child that has it, when it is born with it', () => {
    const c = chance(11);
    const all = Array.from({ length: 30 }, () => conceive({ parents: [called('Prowler')], much: 0.4, skins: 20, guest: shape(ENDS) }, c)).filter((x) => x !== null);
    expect(all.length).toBeGreaterThan(5);
    for (const k of all) expect(lives(k, shape(ENDS))).toBe(true);
  });

  test('is still sound when it is read again, and what nobody could have is not believed', () => {
    const own = hosting(hosting(called('Pip'), shape(HUMPS))!, rests)!;
    const again = JSON.parse(JSON.stringify(own)) as Creature;
    make.settle(again);
    expect(genesOf(again)).toEqual(genesOf(own));
    expect(bent({ rest: ['wave', 'hunger'], eat: 'food', sing: 'hunger' })).toEqual({ eat: 'food' });
    expect(bent({ rest: 'nonsense' })).toBeUndefined();
    expect(arriving(undefined)).toBe(BORN_WITH);
  });
});

describe('the line of a pattern', () => {
  const picture = (light: (x: number) => number): { data: number[]; width: number; height: number } => {
    const [width, height] = [48, 36];
    return { width, height, data: Array.from({ length: width * height * 4 }, (_, i) => (i % 4 === 3 ? 255 : 255 * light((Math.floor(i / 4) % width) / (width - 1)))) };
  };
  test('goes from its darkest to its lightest, from left to right', () => {
    const line = lineOf(picture((x) => 0.2 + 0.5 * x))!;
    expect(line).toHaveLength(HEIGHTS);
    expect([line[0], line.at(-1)]).toEqual([0, 1]);
    expect(line).toEqual([...line].sort((a, b) => a - b));
  });
  test('is none where it is all alike', () => expect(lineOf(picture(() => 0.5))).toBeNull());
  test('is told in words', () => {
    const own = hosting(called('Pip'), pattern)!;
    expect(grows({ whose: 'trunk', what: 'trunk', rule: own.outline!, site: null }, growing)).toBe('From front to back, this follows a line across a pattern: where the pattern is dark, it has 0.55 times its usual thickness; where it is light, it has 1.6 times its usual thickness.');
  });
});

test('only a rule about places along a body goes from one to another', () => {
  expect([HUMPS, ENDS].map(travels)).toEqual([true, true]);
  expect([['if', ['>', 'odd', 0.5], 1.4, 0.6], ['add', 'around', 0.4], 1.2, ['line', 'along', 1, 0]].map((t) => travels(t as Thought))).toEqual([false, false, false, false]);
});

test('a formula is read as it was written', () => {
  for (const t of [HUMPS, ENDS, CALM, 'hunger', 1.5] as Thought[]) expect(heard(said(t))).toEqual(t);
  for (const t of ['', '(add 1', 'add 1)', '()', '(1 2)', 'hunger hunger']) expect(heard(t)).toBeNull();
});

describe('what spreads on the island', () => {
  const animal = (line: number, rest: Thought, kind = line) => ({ line, kind, mind: { ...BORN_WITH, urges: BORN_WITH.urges.with(4, rest) } });
  /** Each with numbers of its own. */
  const herd = (n: number, line: number) => Array.from({ length: n }, (_, k) => animal(line, ['if', ['>', 'danger', 0.1 + k / 100], 'hurt', 'tired']));
  test('counts once many have it, in more than one family, whatever its numbers are', () => {
    const found = spreading([...herd(24, 1), ...herd(8, 2)], () => undefined);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ urge: 'rest', animals: 32, families: 2 });
    expect(spreading(herd(40, 1), () => undefined)).toEqual([]); // one family
    expect(spreading([...herd(36, 1), ...herd(3, 2)], () => undefined)).toEqual([]); // hardly another
    expect(spreading([...herd(12, 1), ...herd(12, 2)], () => undefined)).toEqual([]); // too few
  });
  test('is never a mere amount, which listens to nothing', () => {
    const deaf: Thought = ['min', 0.95, 0.64];
    expect(behaviours({ rest: deaf, hunt: ['mul', 0.5, ['rising', 'prey']] })).toMatchObject([{ urge: 'hunt' }]);
    expect(spreading([1, 2].flatMap((line) => Array.from({ length: 20 }, () => animal(line, deaf))), () => undefined)).toEqual([]);
  });
  test('may be a body shape, and never what all are born with', () => {
    const all = [1, 2].flatMap((line) => Array.from({ length: 20 }, () => animal(line, BORN_WITH.urges[4]!)));
    const bodies = [1, 2].map((k) => ({ ...called('Pip'), outline: ['add', 0.4, ['mul', 1.2 + k / 50, ['wave', ['mul', 'along', 3]]]] as Thought }));
    expect(spreading(all, () => undefined)).toEqual([]);
    expect(spreading(all, (kind) => bodies[kind - 1])).toMatchObject([{ urge: '', animals: 40, families: 2 }]);
  });
});

test('what spreads is told of once, two kinds at a time, and again if it could not be told', async () => {
  const spread = (rule: Thought) => ({ urge: 'rest' as const, rule, animals: 40, families: 2 });
  const [a, b, c] = [spread(CALM), spread(['max', 'hurt', 'tired']), spread(['add', 'tired', 0.2])];
  const told: string[][] = [];
  let hears = false;
  const tell = dropping(async (found) => {
    if (!hears) throw new Error('nobody there');
    told.push(found.map((f) => f.formula));
  });
  tell([a, b, c]);
  await Promise.resolve().then(() => undefined);
  hears = true;
  tell([a, b, c]);
  tell([spread(['if', ['>', 'danger', 0.3], 'hurt', 'tired']), b, c]);
  tell([a, b, c]);
  expect(told).toEqual([[said(CALM), '(max hurt tired)'], ['(add tired 0.2)']]);
});

describe('what a symbiont is called', () => {
  test('says how a shape goes', () => {
    const is = (text: string) => course(heard(text)!);
    expect(is(said(HUMPS))).toEqual({ is: 'humps', humps: 3 });
    expect(is(said(ENDS))).toEqual({ is: 'ends' });
    expect(['(add 0.5 along)', '(less 1.8 along)', '(if (> along 0.5) 1.8 0.6)', '(if (> along 0.5) 0.6 1.8)', '(add 0.4 (wave along))'].map((s) => is(s).is)).toEqual(['rises', 'falls', 'up', 'down', 'middle']);
  });
  test('says when a behaviour comes, but not what all animals do by nature, and is never the same twice', () => {
    expect(epithet('rest', CALM, inEnglish, [])).toBe('Rests when hurt');
    expect(epithet('eat', ['max', 'hunger', 'age'], inEnglish, [])).toBe('Eats more as it ages');
    expect(epithet('eat', ['max', 'hunger', 'age'], inFrench, [])).toBe('Mange plus en vieillissant');
    const names: string[] = [];
    for (let k = 0; k < 5; k++) names.push(epithet('rest', CALM, inEnglish, names));
    expect(new Set(names).size).toBe(5);
    for (const say of [inEnglish, inFrench]) for (const u of URGES) for (const t of [1, 'food', ['rising', 'danger'], ['less', 1, 'flee']] as Thought[]) expect(epithet(u, t, say, [])).toMatch(/^\p{Lu}[^{}]*$/u);
  });
  test('and what a behaviour does in an image depends on how it is made', () => {
    expect([CALM, ['max', 'hunger', 'age'], ['min', 'food', 'prey'], ['add', 'hunger', 0.2]].map((t) => choice(t as Thought))).toEqual(['if', 'max', 'min', 'other']);
  });
});

test('some young take something in, the same ones for the same seed', () => {
  const there = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  expect(handedOut(there, 'none', 4)).toEqual([]);
  expect(handedOut([], 'many', 4)).toEqual([]);
  const many = handedOut(there, 'many', 4);
  expect(new Set(many).size).toBe(3);
  expect(handedOut(there, 'many', 4)).toEqual(many);
  expect(handedOut([{ id: 'a' }], 'many', 4)).toEqual(['a', 'a', 'a']);
  expect((['none', 'few', 'many'] as const).map((s) => shareOf(handedOut(there, s, 9)))).toEqual(['none', 'few', 'many']);
  const own = takers(many, 6, 4);
  expect(own).toHaveLength(6);
  expect(own.filter(Boolean).sort()).toEqual([...many].sort());
  expect(takers(many, 6, 4)).toEqual(own);
});

test('a symbiont is shown by one who has it, or else by one who could', () => {
  const kinds = founders.map((f) => ({ key: f.name, genes: genesOf(f.creature) })) as unknown as Parameters<typeof sitterOf>[2];
  const one = { id: 'x1', sort: 'shape', urge: '', rule: HUMPS, line: null, creature: null } as unknown as Known & Symbiont;
  const sitter = sitterOf(one, [], kinds)!;
  expect(lives(sitter.genes, shape(HUMPS))).toBe(true);
  expect(sitter.key).toContain('x1'); // so that its portrait is not taken for that of the one it was made from
  expect(sitterOf(one, [kinds[2]!], kinds)).toBe(kinds[2]);
  expect(sitterOf(one, [], [])).toBeNull();
});
