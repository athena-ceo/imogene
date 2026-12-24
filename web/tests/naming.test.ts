// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { GENES } from '../src/drawing/catalogue';
import type { Tree } from '../src/drawing/plan';
import { TELLING, TONES, propose, tone } from '../src/naming';
import { LANGUAGES, languageOf } from '../src/words';

const field = (...colours: [number, number, number][]): Uint8Array => new Uint8Array(colours.flatMap((c) => [...c, 255]));
const shell: Tree = ['image', ['form', ['add', ['noise', 1.2, 3], ['shell', 3.2, 24, 3]]], ['light', ['relief', ['form'], 0.4, 0.8]], ['colour', { rgb: [1, 0.8, 0] }]];

describe('the name of an image', () => {
  test.each([
    ['red', [200, 20, 20]], ['pink', [250, 190, 190]], ['orange', [240, 140, 30]], ['brown', [110, 60, 20]], ['yellow', [230, 200, 20]], ['green', [30, 140, 50]],
    ['teal', [20, 150, 150]], ['blue', [20, 60, 200]], ['violet', [120, 40, 200]], ['pink', [230, 60, 160]], ['red', [200, 20, 40]], ['dark', [10, 12, 14]], ['grey', [128, 128, 130]], ['pale', [240, 240, 236]],
  ] as [string, [number, number, number]][])('sees %s in %j', (name, colour) => {
    expect(tone(field(colour))).toBe(name);
  });

  test('takes the colour one sees most, whatever is grey', () => {
    expect(tone(field([20, 20, 20], [20, 20, 20], [20, 60, 200], [30, 70, 210], [240, 140, 30]))).toBe('blue');
  });

  test.each(Object.entries(LANGUAGES))('is said in %s for every gene and colour', (language, t) => {
    expect(languageOf(t)).toBe(language);
    for (const gene of TELLING) {
      expect(GENES[gene], gene).toBeDefined();
      for (const seen of TONES) {
        const names = [0, 1, 2, 3].map((id) => propose(t.naming, ['free', [gene]] as Tree, seen, `000${id}`, []));
        expect(new Set(names).size).toBe(4);
        for (const name of names) expect(name).toMatch(/^\p{Lu}.{4,38}$/u);
      }
    }
  });

  test('says what is most telling in the formula, and is the same each time', () => {
    const { naming } = LANGUAGES.en;
    expect(propose(naming, shell, 'yellow', '0000', [])).toBe('Golden shell');
    expect(propose(naming, shell, 'yellow', '0000', [])).toBe('Golden shell');
    expect(propose(LANGUAGES.fr.naming, shell, 'yellow', '0000', [])).toBe('Coquillage d’or');
    expect(propose(naming, ['free', ['shell', 3, 2, 1]], 'dark', 'not hexadecimal', [])).toBe('Midnight shell');
  });

  test('is never one already taken', () => {
    const taken: string[] = [];
    for (let n = 0; n < 30; n++) taken.push(propose(LANGUAGES.en.naming, shell, 'yellow', '0002', taken));
    expect(new Set(taken).size).toBe(30);
    expect(taken[4]).toMatch(/ 2$/);
  });
});
