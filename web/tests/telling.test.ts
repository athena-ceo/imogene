// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { BORN_WITH, HEARD, taught, URGES } from '../src/ecosystem/mind';
import { english, french, gauge, rule, type Said, type Telling } from '../src/telling';
import { isCall, partAt, type Thought } from '../src/thought';
import { chance } from '../src/world/land';

const plain = (s: Said): string => s.map((x) => x.text).join('');
const told = (t: Thought, part: number[] | null = null, say: Telling = english): string => rule('rest', t, part, say).map(plain).join(' ');
const CALM: Thought = ['if', ['>', 'danger', 0.1], 0, 'tired'];

test('a rule says first what is sensed, and last the urge that follows', () => {
  expect(told(CALM)).toBe('If the danger is more than 0.1, it has no urge to rest; otherwise, its tiredness sets its urge to rest.');
  expect(told(['less', 1.34, 'hunger'])).toBe('Take 1.34 minus its hunger: that sets its urge to rest.');
  expect(told('hunger')).toBe('Its hunger sets its urge to rest.');
  expect(told(1)).toBe('Its urge to rest is always 1.');
  expect(told(['if', ['>', 'age', 'flee'], 0.03, 1])).toBe('If its age is more than its urge to flee, its urge to rest is 0.03; otherwise, it is 1.');
  expect(told(CALM, null, french)).toBe('Si le danger dépasse 0,1, il n’a aucune envie de se reposer ; sinon, sa fatigue règle son envie de se reposer.');
});

test('a part that is pointed at gets a name, and is spoken of by it', () => {
  expect(told(CALM, [1])).toBe('Let enough danger mean that the danger is more than 0.1. If there is enough danger, it has no urge to rest; otherwise, its tiredness sets its urge to rest.');
  expect(plain(gauge('rest', CALM, [1], english))).toBe('How true it is right now that there is enough danger');
  const eats: Thought = ['min', ['rising', 'food'], 'hunger'];
  expect(told(eats, [1])).toBe('Let the rise in food be how fast the food around grows. Take the smaller of its hunger and the rise in food: that sets its urge to rest.');
  expect(plain(gauge('rest', eats, [1], english))).toBe('How strong the rise in food is right now');
  expect(told(CALM, [1], french)).toBe('Disons qu’il y a assez de danger quand le danger dépasse 0,1. S’il y a assez de danger, il n’a aucune envie de se reposer ; sinon, sa fatigue règle son envie de se reposer.');
  expect(told(eats, [1], french)).toBe('Appelons hausse de la nourriture la vitesse à laquelle la nourriture autour de lui augmente. Prenons la plus petite valeur entre sa faim et la hausse de la nourriture : cela règle son envie de se reposer.');
  // the whole rule is the urge, which has a name
  expect(told(CALM, [])).toBe(told(CALM));
  expect(plain(gauge('rest', CALM, [], english))).toBe('How strong its urge to rest is right now');
});

describe.each([['English', english], ['French', french]] as const)('in %s', (_, say) => {
  test('every part of whatever evolves can be told', () => {
    const c = chance(8);
    let mind = BORN_WITH;
    const words = new Set<string>();
    const walk = (t: Thought, way: number[], each: (way: number[]) => void): void => {
      each(way);
      if (isCall(t) && t[0] !== 'rising') (t.slice(1) as Thought[]).forEach((x, k) => walk(x, [...way, k + 1], each));
    };
    for (let k = 0; k < 400; k++) {
      mind = taught(mind, null, c, 0.6, 0.16);
      mind.urges.forEach((t, u) =>
        walk(t, [], (way) => {
          const all = [...rule(URGES[u]!, t, way, say), gauge(URGES[u]!, t, way, say)].map(plain);
          for (const s of all) {
            expect(s).toMatch(/^\p{Lu}/u);
            expect(s).not.toMatch(/undefined|NaN|[‹›*]|\bde (le|les|il)\b|\b(que|si) il\b/i);
          }
          const part = partAt(t, way);
          words.add(isCall(part) ? part[0] : typeof part === 'string' ? part : 'number');
        }),
      );
    }
    for (const w of HEARD) expect(words).toContain(w);
  });
});
