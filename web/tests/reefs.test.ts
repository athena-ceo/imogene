// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { Quaternion, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { WIDE } from '../src/ecosystem/country';
import { Ecosystem, SETTLES } from '../src/ecosystem/ecosystem';
import { LAWS, type Laws } from '../src/ecosystem/laws';
import { footing } from '../src/ecosystem/near/grove';
import { packed, unpacked } from '../src/ecosystem/packing';
import { breadth, type Coral, drifted, opening, R, type Reef } from '../src/ecosystem/reefs';
import { lookOf } from '../src/silica/look';
import { nature } from '../src/world/nature';
import { homeland } from '../src/world/terrain';
import { country, middle, three } from './somewhere';

const GENES = [0.5, 0.6, 0, 0.3, 0.2];
const coral = (more: Partial<Coral> = {}): Coral => ({ at: 1, genes: GENES, x: middle.x, y: middle.y, mass: 4, ...more });
const island = (corals: Coral[], laws: Partial<Laws> = {}, landings = three()): Ecosystem => new Ecosystem(7, country, landings, laws, corals);
const live = (e: Ecosystem, until: number): Ecosystem => {
  while (e.tick < until) e.step();
  return e;
};
const trace = (e: Ecosystem): string => JSON.stringify([e.reefs.save(), e.animals.map((a) => [a.id, a.x, a.y, a.store]), e.ground.total()]);
/** An island where nobody lives, with as much of the dead around the middle as one says. */
const feast = (dead: number, corals = [coral()]): Ecosystem => {
  const e = live(island(corals, { brings: 0 }, []), 1);
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) e.ground.remains[e.ground.at(middle.x + i, middle.y + j)] = dead;
  return e;
};

describe('a reef', () => {
  test('makes nothing and loses nothing, whether it feeds, seeds, starves or falls to dust', () => {
    const e = feast(3, [coral(), coral({ x: middle.x + 12, genes: [0.1, 0, 0.9, 0.9, 1] })]);
    const before = e.total();
    live(e, 6000);
    expect(e.reefs.all.length).toBeGreaterThan(2);
    expect(Math.abs(e.total() / before - 1)).toBeLessThan(1e-6);
  });

  test('grows on the dead, and starves without them: then its skeleton stays, and weathers away', () => {
    const [fed, starved] = [feast(3), feast(0)];
    for (const e of [fed, starved]) live(e, 1500);
    expect(fed.reefs.all[0]!.mass).toBeGreaterThan(1.5 * starved.reefs.all[0]!.most);
    expect(fed.reefs.all[0]!.dead).toBeGreaterThan(0);
    live(starved, 6000);
    const [ruin] = starved.reefs.all as [Reef];
    expect(ruin.died).toBeGreaterThan(0);
    expect(ruin.mass).toBeLessThan(ruin.most);
    expect(live(starved, 30_000).reefs.all).toHaveLength(0);
  });

  test('has young near it, a little unlike it, that keep their distance and know whom they come from', () => {
    const e = live(feast(8), 5000);
    const young = e.reefs.all.filter((r) => r.parent);
    expect(young.length).toBeGreaterThan(1);
    expect(young.some((r) => r.genes.some((v, k) => v !== Math.fround(GENES[k]!)))).toBe(true);
    for (const r of young) {
      expect(r.line).toHaveLength(r.generation + 1);
      expect(r.line.slice(-2)).toEqual([r.parent, r.id]);
      expect(r.genes.every((v) => v >= 0 && v <= 1)).toBe(true);
    }
    for (const [a, b] of e.reefs.all.flatMap((a) => e.reefs.all.filter((b) => b.id > a.id).map((b) => [a, b] as const))) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(LAWS.spaces);
  });

  test('lets in those that fit its mesh, keeps the others out, and lets everyone leave', () => {
    const { reefs, ground } = live(feast(3), 200);
    const [r] = reefs.all as [Reef];
    const [inside, outside] = [ground.at(r.x, r.y), ground.at(r.x + breadth(r.most) + 2, r.y)];
    const [small, large] = [opening(r.genes) - 0.1, opening(r.genes) + 0.1];
    expect([reefs.shelters(inside, small), reefs.shelters(inside, large), reefs.shelters(outside, small)]).toEqual([true, false, false]);
    expect([reefs.stops(outside, inside, small), reefs.stops(outside, inside, large), reefs.stops(inside, outside, large)]).toEqual([false, true, false]);
  });
});

test('an island with reefs has one history, and a moment of it is enough to go on', async () => {
  const corals = [coral(), coral({ x: middle.x + 15, at: 400 })];
  const whole = live(island(corals), 2400);
  const half = live(island(corals), 5 * SETTLES);
  const kept = await unpacked(await packed(half.save()));
  live(half, 6 * SETTLES); // what is lived after it was saved changes nothing in it
  expect(trace(live(island(corals).restore(kept), 2400))).toBe(trace(whole));
});

test('the sea brings more reefs later, takes as much from the soil, and none where one stands', () => {
  const brought = (laws: Partial<Laws>): Ecosystem => live(island([coral()], { brings: 40, ...laws }, []), 1700);
  const [some, none] = [brought({}), brought({ brings: 0 })];
  const first = some.reefs.all.filter((r) => !r.parent);
  expect(first.length).toBeGreaterThan(2);
  expect(none.reefs.all.filter((r) => !r.parent)).toHaveLength(1);
  expect(Math.abs(some.total() / none.total() - 1)).toBeLessThan(1e-6);
  for (const r of first) expect(some.ground.dry(r.x, r.y)).toBe(true);
  expect(trace(brought({}))).toBe(trace(some));
});

test('reefs drift ashore on dry land, the same ones for the same island', () => {
  const some = drifted(5, country);
  expect(some).toEqual(drifted(5, country));
  expect(some).not.toEqual(drifted(6, country));
  for (const { x, y } of some) expect(country.land[y * WIDE + x]).toBe(1);
});

test('one can read on a skeleton whom it lets in and how far it reaches', () => {
  const at = (gene: number, v: number) => lookOf([1, 9], GENES.map((g, k) => (k === gene ? v : g)));
  expect(at(R.mesh, 1).hole).toBeGreaterThan(at(R.mesh, 0).hole as number);
  expect(at(R.mesh, 1).tiles).toBeLessThan(at(R.mesh, 0).tiles as number);
  expect(at(R.reach, 1).length).toBeGreaterThan(at(R.reach, 0).length as number);
  expect(lookOf([1, 9], GENES)).toEqual(lookOf([1, 9], GENES));
  expect(lookOf([1, 9], GENES).seed).not.toBe(lookOf([1, 8], GENES).seed);
});

test('on a slope a reef leans with the ground, and its foot is nowhere in the air', () => {
  const land = homeland(nature(3, { shape: 'towers' }));
  const wide = 0.85;
  let steep = 0;
  for (let x = -60; x <= 60; x += 4)
    for (let z = -60; z <= 60; z += 4) {
      if (land.height(x, z) < 0.3 || land.slope(x, z) > 0.75) continue; // where nothing lives
      const { y, up } = footing((a, b) => land.height(a, b), x, z, wide);
      steep += Number(up.y < 0.9);
      for (let a = 0; a < 6.28; a += 0.4) {
        const foot = new Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(wide).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up));
        expect(y + foot.y - land.height(x + foot.x, z + foot.z)).toBeLessThan(0.15);
      }
    }
  expect(steep).toBeGreaterThan(10);
});
