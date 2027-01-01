// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, it } from 'vitest';
import { bodyOf } from '../src/flora/body';
import { FLORA, type Kind, KINDS } from '../src/flora/first';
import { child, cross, PARTS, type Plant } from '../src/flora/genome';

const inRange = ({ genes }: Plant, name: string): void => {
  for (const [part, ranges] of Object.entries(PARTS)) for (const [gene, [a, b]] of Object.entries(ranges)) {
    const v = (genes[part as keyof typeof PARTS] as Record<string, number>)[gene]!;
    expect(v, `${name} ${part}.${gene}`).toBeGreaterThanOrEqual(a);
    expect(v, `${name} ${part}.${gene}`).toBeLessThanOrEqual(b);
  }
};
const grows = (k: Plant, name: string): void => {
  inRange(k, name);
  const t = performance.now();
  const { parts, index } = bodyOf(k);
  const p = parts.position;
  let [low, high, wide] = [Infinity, -Infinity, 0];
  for (let i = 0; i < p.length; i += 3) [low, high, wide] = [Math.min(low, p[i + 1]!), Math.max(high, p[i + 1]!), Math.max(wide, Math.hypot(p[i]!, p[i + 2]!))];
  if (process.env.TELL) console.log(name.padEnd(18), 'triangles', index.length / 3, 'ms', Math.round(performance.now() - t), 'tall', high.toFixed(2), 'low', low.toFixed(2), 'wide', wide.toFixed(2));
  expect(Object.values(parts).every((a) => a.every(Number.isFinite)), name).toBe(true);
  expect(index.length / 3, name).toBeGreaterThan(60);
  expect(index.length / 3, name).toBeLessThan(260_000);
  expect(high, name).toBeGreaterThan(0.05);
  expect(high, name).toBeLessThan(11);
};

describe('what grows on land', () => {
  it.each(KINDS)('%s grows, and so do its young', (name) => {
    grows(FLORA[name], name);
    for (let s = 1; s < 4; s++) grows(child(FLORA[name], s * 7), `${name} ${s}`);
  });
  it('the same seed gives the same one', () => {
    expect(child(FLORA.lily, 5)).toEqual(child(FLORA.lily, 5));
    expect(bodyOf(FLORA.lily)).toEqual(bodyOf(FLORA.lily));
    expect(cross(FLORA.lily, FLORA.palm, 5)).toEqual(cross(FLORA.lily, FLORA.palm, 5));
  });
  it('one drawn plainly keeps its shape, for fewer triangles', () => {
    let [whole, plain] = [0, 0];
    for (const name of KINDS) {
      const tall = ({ parts }: ReturnType<typeof bodyOf>): number => parts.position.reduce((most, v, i) => (i % 3 === 1 && v > most ? v : most), 0);
      const [a, b] = [bodyOf(FLORA[name]), bodyOf(FLORA[name], 8)];
      whole += a.index.length;
      plain += b.index.length;
      expect(tall(b) / tall(a), name).toBeGreaterThan(0.8);
      expect(tall(b) / tall(a), name).toBeLessThan(1.25);
    }
    expect(plain).toBeLessThan(whole * 0.5);
  });
  it('any two can be crossed, and the young take after both', () => {
    for (let n = 0; n < 40; n++) {
      const [a, b] = [KINDS[(n * 5) % KINDS.length] as Kind, KINDS[(n * 7 + 3) % KINDS.length] as Kind];
      if (a === b) continue;
      const k = cross(FLORA[a], FLORA[b], n);
      grows(k, `${a} x ${b}`);
      expect(k.genes).not.toEqual(FLORA[a].genes);
      expect(k.genes).not.toEqual(FLORA[b].genes);
    }
  });
  it('stays within bounds after many births', () => {
    for (const name of KINDS) {
      let k: Plant = FLORA[name];
      for (let s = 1; s < 25; s++) k = child(k, s);
      grows(k, `${name} 24 on`);
    }
  });
});
