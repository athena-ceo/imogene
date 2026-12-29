// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Changing a formula piece by piece gives what the genetic engine would read in it.
import { describe, expect, test } from 'vitest';
import type { Draft, Writing } from '../src/api';
import { type Reading, Saver, alone, colourOf, core, meaning, nearColour, nameOf, nearest, partAt, partUnder, relaid, roots, splice, takes, twigs, without } from '../src/draft';
import { GENES, isSetting } from '../src/drawing/catalogue';
import { type Tree, isCall, typeOf } from '../src/drawing/plan';
import { flat, laidOut, pretty, spoken, standing, treeOf, typed, within, words, written } from '../src/formula';
import { LANGUAGES } from '../src/words';
import { breed, read, readings } from '../tools/genome.mjs';

const some: Reading[] = readings(breed(30, 11).map((i) => pretty(i.text, 50)));

describe('a formula changed in place', () => {
  test('a number or a colour is put in, and every other part is still where it is said to be', () => {
    const changed = some.flatMap((r) =>
      Object.keys(r.places).flatMap((path): Reading[] => {
        const part = partAt(r.tree, path);
        if (part === undefined || isCall(part)) return [];
        if (typeof part !== 'number') return [splice(r, path, 'peachpuff', colourOf('ffdab9').tree)!];
        const way = path.split('.');
        const slot = takes(partAt(r.tree, way.slice(0, -1).join('.'))!)[+way.at(-1)!];
        const v = slot && isSetting(slot) ? slot.min : 0.125;
        return [splice(r, path, String(v), v)!];
      }),
    );
    expect(changed.length).toBeGreaterThan(200);
    const again: Reading[] = readings(changed.map((c) => c.text));
    changed.forEach((c, n) => {
      expect(c.places).toEqual(again[n]!.places);
      if (!c.text.includes('peachpuff')) expect(c.tree).toEqual(again[n]!.tree); // a colour chosen by eye is held a little finer
    });
  });

  test('a part is taken away, and what it held takes its place', () => {
    let taken = 0;
    for (const r of some)
      for (const { path } of twigs(r.tree)) {
        const inside = core(r.tree, path);
        if (!inside) continue;
        const next = without(r, path, inside)!;
        expect(typeOf(partAt(next.tree, path)!)).toBe(typeOf(partAt(r.tree, path)!));
        expect(read([next.text])[0]).toEqual(next.tree);
        if (++taken > 12) return;
      }
    expect(taken).toBeGreaterThan(5);
  });

  test('laid out another way, every part is still where it is said to be', () => {
    const other = some.map((r) => relaid(r, pretty(flat(r.text), 24)));
    const again: Reading[] = readings(other.map((r) => r.text));
    other.forEach((r, n) => expect(r).toEqual(again[n]));
  });

  test('a place that is not known changes nothing', () => {
    expect(splice({ ...some[0]!, places: {} }, roots(some[0]!.tree)[0]!, '1', 1)).toBeNull();
  });
});

test('the caret finds the part it is in, never a setting', () => {
  for (const r of some.slice(0, 10))
    for (let caret = 0; caret <= r.text.length; caret += 3) {
      const path = partUnder(r, caret);
      expect(partAt(r.tree, path)).toBeDefined();
      expect(twigs(r.tree).map((t) => t.path)).toContain(path);
    }
});

test('a part that has gone leaves its nearest', () => {
  const [r] = readings(['(image (form (add (noise 2 3) x)) (light 0.9) (colour (palette form teal coral linen)))']) as [Reading];
  expect(nearest(r.tree, '0.0.0')).toBe('0.0.0');
  expect(nearest(r.tree, '0.0.0.0')).toBe('0.0.0'); // a setting belongs to its gene
  expect(nearest(r.tree, '0.0.1.4.2')).toBe('0.0.1');
  expect(nearest(r.tree, '7.7')).toBe('0.0');
});

test('every part of the tree is drawn once, each with an image of its own', () => {
  for (const r of some) {
    const all = twigs(r.tree);
    expect(new Set(all.map((t) => `${t.x} ${t.y}`)).size).toBe(all.length);
    for (const t of all) {
      const seen = alone(r.tree, t.path) as [string, Tree];
      expect(seen[0]).toBe('free');
      expect(JSON.stringify(seen)).not.toMatch(/"(form|inner)"/);
      expect(typeOf(seen[1])).toBe('colour');
    }
  }
});

test('a colour has its name if it has one', () => {
  expect(colourOf('ff7f50').text).toBe('coral');
  expect(nameOf(colourOf('ff7f50').tree)).toBe('coral');
  const other = colourOf('123456');
  expect(other.text).toMatch(/^#\(/);
  const [there] = read([`(free ${other.text})`]);
  expect(nameOf(there[1])).toBe('#123456');
});

test('a formula on one line says the same, without its remarks', () => {
  const [{ text }] = breed(1, 5) as { text: string }[] as [{ text: string }];
  expect(flat(pretty(text, 30))).toBe(text);
  expect(flat('(free ; a remark (\n  coral )')).toBe('(free coral)');
});

test('a part of a text is counted in words', () => {
  const text = '(a (b 1  2) gold)';
  const [from, to] = within(text, [3, 11]);
  expect(words(text).filter((w) => w.kind !== 'space').slice(from, to).map((w) => w.text)).toEqual(['(', 'b', '1', '2', ')']);
});

test.each(['en', 'fr'] as const)('every gene and setting has its words in %s', (language) => {
  const t = LANGUAGES[language];
  expect(Object.keys(t.genes.about).sort()).toEqual(Object.keys(GENES).sort());
  for (const gene of Object.values(GENES))
    for (const s of gene.takes) if (isSetting(s) && !s.seed) expect(t.settings[s.name ?? '']).toBeTruthy();
  expect(Object.keys(t.families)).toEqual(Object.keys(LANGUAGES.en.families));
});

describe('what is written is sent', () => {
  const answer = (w: Writing): Draft => ({ text: w.text, photos: [null, null], image: null, undo: true, reading: null, mistake: null });
  const writing = (text: string, step = false): Writing => ({ text, step });

  test('one at a time, the latest only, and a step is never lost', async () => {
    const sent: Writing[] = [];
    const heard: string[] = [];
    let free = (): void => undefined;
    const saver = new Saver(
      (w) => {
        sent.push(w);
        return new Promise((done) => (free = () => done(answer(w))));
      },
      (d) => heard.push(d.text),
      () => undefined,
    );
    saver.put(writing('a', true));
    saver.put(writing('b', true));
    saver.put(writing('c'));
    free();
    await Promise.resolve().then(() => undefined);
    await new Promise((done) => setTimeout(done));
    free();
    await saver.idle();
    expect(sent).toEqual([writing('a', true), writing('c', true)]);
    expect(heard).toEqual(['c']);
  });

  test('a failure is said, and the next change is sent', async () => {
    let broken = true;
    const said: unknown[] = [];
    const saver = new Saver((w) => (broken ? Promise.reject(new Error('no')) : Promise.resolve(answer(w))), (d) => said.push(d.text), (e) => said.push((e as Error).message));
    saver.put(writing('a'));
    await saver.idle();
    broken = false;
    saver.put(writing('b'));
    await saver.idle();
    expect(said).toEqual(['no', 'b']);
  });
});

describe('a formula laid out as it is typed', () => {
  const WIDTH = 28;
  /** Types letter by letter, or erases, as the field does. */
  const press = (at: { text: string; caret: number }, key: string): { text: string; caret: number } => {
    const [a, b] = [at.text.slice(0, at.caret), at.text.slice(at.caret)];
    if (key === '<') return typed(at.text, a.slice(0, -1) + b, at.caret - 1, 'deleteContentBackward', WIDTH);
    if (key === '>') return typed(at.text, a + b.slice(1), at.caret, 'deleteContentForward', WIDTH);
    return typed(at.text, a + key + b, at.caret + 1, 'insertText', WIDTH);
  };
  const type = (text: string, caret: number, keys: string) => [...keys].reduce(press, { text, caret });
  const all: string[] = breed(20, 4).map((i) => i.text);

  test('letter by letter, it ends as it would be shown, the caret after the last', () => {
    for (const f of all) {
      const end = type('', 0, f);
      expect(end).toEqual({ text: pretty(f, WIDTH), caret: pretty(f, WIDTH).length });
    }
  });

  test('laid out again at any moment, nothing moves', () => {
    const f = '(image (form (ridge (shell 4.957 10.686 1))) (light (relief form 0.35 0.736)) (colour (palette form teal coral linen)))';
    for (const width of [20, 28, 33, 47, 48])
      for (let n = 1; n <= f.length; n++) {
        const once = laidOut(f.slice(0, n), width, n);
        expect(laidOut(once.text, width, once.caret)).toEqual(once);
      }
  });

  test('pasted whole, or in any layout, too', () => {
    for (const f of all) for (const w of [20, 60, 1000]) expect(laidOut(pretty(f, w), WIDTH).text).toBe(pretty(f, WIDTH));
  });

  test('a letter put in anywhere and taken out leaves all as it was', () => {
    for (const f of all.slice(0, 6)) {
      const text = pretty(f, WIDTH);
      for (let caret = 1; caret < text.length; caret++) {
        if (/\s/.test(text[caret - 1]!) && /\s/.test(text[caret]!)) continue;
        const after = type(text, caret, '1<');
        expect(spoken(after.text)).toBe(spoken(text));
      }
    }
  });

  test('a new argument is written in the middle', () => {
    const text = pretty('(free (palette (noise 1.5 3) teal coral linen))', WIDTH);
    const end = type(text, text.indexOf('teal') + 4, ' gold');
    expect(end.text).toBe(pretty('(free (palette (noise 1.5 3) teal gold coral linen))', WIDTH));
    expect(end.text.slice(0, end.caret)).toMatch(/gold$/);
    const nested = type(text, text.indexOf('(noise'), '(sin ');
    expect(spoken(nested.text)).toContain('( sin ( noise');
  });

  test('the space at the start of a line is erased as one', () => {
    const text = pretty('(free (palette (noise 1.5 3) teal coral linen))', WIDTH);
    expect(text).toMatch(/\n +coral/);
    expect(type(text, text.indexOf('coral'), '<').text.replace(/\s+/g, ' ')).toContain('tealcoral');
    expect(type(text, text.indexOf('teal') + 4, '>').text.replace(/\s+/g, ' ')).toContain('tealcoral');
    // before a bracket nothing can join, but the caret goes back
    const back = type(text, text.indexOf('(noise'), '<');
    expect(back).toEqual({ text, caret: text.indexOf('palette') + 'palette'.length });
  });

  test.each(['', 'teal', '(free teal) ; mine', '(free teal))', '(a) (b)', ' ', '#(1 0'])('what cannot be laid out is left as it is: %j', (text) => {
    expect(laidOut(text, 5, text.length)).toEqual({ text, caret: text.length });
  });
});

describe('every word of a formula says what it is there', () => {
  const texts = [...breed(40, 3), ...breed(30, 4, ['--photos', '2'])].map((i: { text: string }) => i.text);
  // and some of them move
  for (const how of ['wander', 'breathe', 'beat']) texts.push(texts.find((t) => t.startsWith('(image'))!.replace(/\)$/, ` (motion (${how} 0.3 0.6)))`));
  const all: Reading[] = readings(texts);

  test('it stands where the engine reads it, and the tree is the one the engine reads', () => {
    for (const { text, tree, places } of all) {
      const solid = words(text).filter((w) => w.kind !== 'space');
      const ends = solid.map(((at) => (w) => (at += w.text.length))(0));
      const tight = (n: number): number => text.slice(0, n).replace(/\s/g, '').length;
      const said = standing(text);
      expect(said).toHaveLength(solid.length);
      // what the engine calls a part begins and ends where the words of that part do
      for (const { path, from, to } of said) {
        const place = places[path];
        if (!place) continue;
        expect([ends[from]! - solid[from]!.text.length, ends[to - 1]].map(Number)).toEqual(place.map(tight));
      }
      expect(new Set(said.map((s) => s.path))).toEqual(new Set([...said.map((s) => s.path), ...Object.keys(places)]));
      expect(written(treeOf(text))).toBe(written(tree));
      expect(standing(pretty(text, 24))).toEqual(said);
    }
  });

  test('and there are words for it in both languages, and a picture wherever something can be seen', () => {
    const met = new Set<string>();
    for (const { text } of all) {
      const tree = treeOf(text);
      for (const { path } of standing(text)) {
        const about = meaning(tree, path);
        met.add(about.kind);
        for (const t of Object.values(LANGUAGES)) {
          const m = t.meaning;
          if (about.kind === 'layer') expect(m.layers[about.layer]).toBeTruthy();
          else if (about.kind === 'rhythm') expect(m.rhythms[about.rhythm]).toBeTruthy();
          else if (about.kind === 'gene') expect(t.genes.about[about.gene]).toBeTruthy();
          else if (about.kind === 'setting') expect(about.setting.seed || t.settings[about.setting.name!]).toBeTruthy();
          else if (about.kind !== 'colour') expect(m[about.kind]).toBeTruthy();
        }
        if (about.kind === 'gene' && about.page) expect(GENES[about.gene]).toBeDefined();
        if (about.kind === 'setting') {
          expect(about.tries.length).toBeGreaterThan(1);
          expect(new Set(about.tries.map((x) => JSON.stringify(x.gives))).size).toBe(about.tries.length);
          expect(about.tries[about.at]!.value).toBe(partAt(tree, path));
        }
      }
    }
    expect([...met].sort()).toEqual(['colour', 'gene', 'layer', 'pace', 'reach', 'rhythm', 'setting', 'value']);
  });

  test('a colour without a name of its own is told by the nearest one', () => {
    expect(nearColour([1, 0, 0])).toBeNull();
    expect(nearColour([0.99, 0.01, 0.01])).toBe('red');
    const about = meaning(treeOf('(free #(0.98 0.02 0.01))'), '0');
    expect(about).toMatchObject({ kind: 'colour', near: 'red' });
  });
});
