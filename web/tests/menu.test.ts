// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The one table of what can be done with each sort of object.
import { expect, test } from 'vitest';
import { ACTS, OFFERS, type Act, type Does, type Sort, offered } from '../src/menu/acts';
import { LANGUAGES } from '../src/words';

const sorts = Object.keys(OFFERS) as Sort[];
const table = (sort: Sort) => Object.entries(OFFERS[sort]) as [Act, readonly string[]][];

test('acts come in one order, for every sort of object', () => {
  for (const sort of sorts) {
    // said in the opposite order, they come out in theirs
    const does = Object.fromEntries(table(sort).reverse().map(([act, ways]) => [act, Object.fromEntries(ways.map((w) => [w, w]))])) as Does<typeof sort, string>;
    const acts = offered(sort, does).map((a) => a.act);
    expect(acts).toEqual(ACTS.filter((a) => acts.includes(a)));
    expect(acts).toHaveLength(table(sort).length);
  }
});

test('what cannot be done anywhere is left out, and an act without any way with it', () => {
  const does = { look: { large: 1 }, family: { sitter: 2 }, share: { share: null, download: 3 }, keep: { keep: null } };
  expect(offered('portrait', does)).toEqual([
    { act: 'look', ways: [{ name: 'large', way: 1 }] },
    { act: 'family', ways: [{ name: 'sitter', way: 2 }] },
    { act: 'share', ways: [{ name: 'download', way: 3 }] },
  ]);
});

test('images and creatures have all eight acts', () => {
  for (const sort of ['image', 'creature'] as const) expect(table(sort).map(([act]) => act).sort()).toEqual([...ACTS].sort());
});

for (const [language, { menu }] of Object.entries(LANGUAGES))
  test(`every way has a name of its own where there is a choice, in ${language}`, () => {
    for (const sort of sorts)
      for (const [act, ways] of table(sort)) {
        if (ways.length < 2) continue;
        const names = (menu.ways[sort] as Partial<Record<Act, Record<string, string>>>)[act]!;
        expect(Object.keys(names)).toEqual([...ways]);
        expect(new Set(Object.values(names)).size).toBe(ways.length);
      }
  });
