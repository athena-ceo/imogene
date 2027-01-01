// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { LOOKS, type Look, call, callings, looks } from '../src/creatures/calling';
import { chance } from '../src/creatures/exact';
import founders from '../src/creatures/founders.json';
import { type Creature, livesIn, type Genes, genesOf, mate, mutate } from '../src/creatures/genes';
import { TONES } from '../src/naming';
import { LANGUAGES } from '../src/words';

const EN = LANGUAGES.en;
const first = founders.filter((f) => livesIn(f.creature as unknown as Creature) === 'land').map((f) => ({ name: f.name, creature: f.creature as unknown as Creature }));
const genes = (name: string): Genes => genesOf(first.find((f) => f.name === name)!.creature);

/** Six young of two of the first creatures, a few generations later. */
function brood(seed: number, generations: number): { genes: Genes; tone: (typeof TONES)[number]; seed: number }[] {
  const c = chance(seed);
  const any = (): Creature => first[Math.floor(c() * first.length)]!.creature;
  let parents = [any(), any()] as [Creature, Creature];
  let young: Creature[] = [];
  for (let g = 0; g < generations; g++) {
    young = Array.from({ length: 6 }, (_, i) => mutate(mate(...parents, c), c, 12, 0.25 + 0.14 * i));
    parents = [young[Math.floor(c() * 6)]!, young[Math.floor(c() * 6)]!];
  }
  return young.map((k, i) => ({ genes: genesOf(k), tone: TONES[k.skin % TONES.length]!, seed: seed + i }));
}

describe('the name of a creature', () => {
  test.each([
    ['Slither', 'snake'], ['Carrier', 'spiral'], ['Dome', 'dome'], ['Sail', 'sail'], ['Tusker', 'tusks'], ['Antler', 'antlers'], ['Reverie', 'spines'], ['Halberd', 'spines'], ['Quintet', 'eyes'],
    ['Hundred', 'legs'], ['Longneck', 'neck'], ['Pip', 'stalks'], ['Prowler', 'ears'], ['Hopper', 'hopper'], ['Strutter', 'biped'], ['Basker', 'tail'],
  ] as [string, Look][])('%s is known by: %s', (name, look) => {
    expect(looks(genes(name))[0]).toBe(look);
  });

  test('says what one sees, in the colour one sees', () => {
    const one = (name: string, tone: (typeof TONES)[number], t = EN): string => callings(t, { genes: genes(name), tone, seed: 0 }, [])[0]!.name;
    expect(one('Longneck', 'orange')).toBe('Amber long-neck');
    expect(one('Longneck', 'orange', LANGUAGES.fr)).toBe('Long-cou d’ambre');
    expect(one('Slither', 'pink')).toBe('Rose serpent');
  });

  test.each(Object.entries(LANGUAGES))('has words in %s for all there is to see, no two the same', (_, t) => {
    const every = LOOKS.flatMap((l) => t.calling[l]);
    expect(new Set(every).size).toBe(2 * LOOKS.length);
    for (const word of every) expect(word).toMatch(/^[\p{L}-]{3,18}$/u);
  });

  test.each(Object.entries(LANGUAGES))('stays short and has no number in %s, however many generations there were', (_, t) => {
    for (let seed = 0; seed < 40; seed++) {
      const names = call(t, brood(seed, 1 + (seed % 12)), []);
      expect(new Set(names).size).toBe(6);
      for (const name of names) expect(name).toMatch(/^\p{Lu}[^\d]{4,34}$/u);
    }
  });

  test('those born together are called after different things, as long as there are any', () => {
    const twins = Array.from({ length: 4 }, () => ({ genes: genes('Hundred'), tone: 'blue' as const, seed: 0 }));
    expect(call(EN, twins, [])).toEqual(['Sapphire many-legs', 'Sapphire grinner', 'Sapphire twig', 'Sapphire ring-back']);
  });

  test('is the same each time, and never one already taken', () => {
    expect(call(EN, brood(3, 5), [])).toEqual(call(EN, brood(3, 5), []));
    const taken: string[] = [];
    for (let n = 0; n < 40; n++) taken.push(...call(EN, [{ genes: genes('Pip'), tone: 'green', seed: n }], taken));
    expect(new Set(taken).size).toBe(40);
    expect(taken.slice(0, 8).join()).not.toMatch(/\d/); // two looks, two words, two colours
    expect(taken[39]).toMatch(/ \d$/);
  });
});
