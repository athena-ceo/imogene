// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Coming down at any moment of the island's history: what is lived again is what was lived.
import { beforeAll, describe, expect, test } from 'vitest';
import founders from '../src/creatures/founders.json';
import type { Creature } from '../src/creatures/genes';
import { grow } from '../src/creatures/growth';
import { CHAPTER, Chronicle, chapter, EACH, live, type Page, type Sight, worth } from '../src/ecosystem/chronicle';
import { WIDE } from '../src/ecosystem/country';
import { type Animal, Ecosystem, type Kind, type Moment } from '../src/ecosystem/ecosystem';
import { G } from '../src/ecosystem/genes';
import { Bodies, coatOf, embody, shadeOf, traits } from '../src/ecosystem/near/bodies';
import { FRAMES } from '../src/ecosystem/near/gait';
import { Visit } from '../src/ecosystem/near/visit';
import { mapped, packed, unmapped, unpacked } from '../src/ecosystem/packing';
import { country, like, three } from './somewhere';

const SEED = 4;
const LIVED = 7000;
/** Everything that decides what comes next. */
const trace = (e: Ecosystem): string => JSON.stringify([e.tick, e.kills, e.births, e.animals.map((a) => [a.id, a.kind, a.x, a.y, a.hx, a.hy, a.store, a.age, a.busy, a.mood, a.about, ...a.genes]), e.ground.total(), e.ground.greenery()]);
/** Its body is asked for with the kinds that the visit knows: they lead back to the creature it descends from. */
const stride = (a: Animal, kinds: ReadonlyMap<number, Kind>): number => {
  for (let k = a.kind; k; k = kinds.get(k)!.of) if (!kinds.has(k)) throw new Error(`kind ${k} of animal ${a.id} is unknown to the visit`);
  return 0.5;
};
const again = (m: Moment | null): Ecosystem => {
  const e = new Ecosystem(SEED, country, three());
  return m ? e.restore(m) : e;
};
/** The island at a step, as it is found again. */
const from = async (tick: number): Promise<Ecosystem> => {
  const e = again(await all.before(tick));
  while (e.tick < tick) e.step();
  return e;
};

const all = new Chronicle();
const truth = new Map<number, string>();
const struck = new Set<string>();
const born = new Set<string>();
beforeAll(() => {
  const e = again(null);
  while (e.tick < LIVED) {
    e.step();
    for (const v of e.events) {
      if (v.what === 'strike' && v.hit) struck.add(`${e.tick} ${v.by}`);
      if (v.what === 'birth') born.add(`${e.tick} ${v.of}`);
    }
    if (e.tick % 501 === 0) truth.set(e.tick, trace(e));
  }
  for (const lived of live(again(null))) {
    all.add(structuredClone(lived)); // as it comes from the other thread
    if (all.now >= LIVED) break;
  }
}, 60_000);

test('the country is dry, in one piece, pale by the water and dark where it is steep', () => {
  const at = (x: number, z: number): number => Math.floor(z + WIDE / 2) * WIDE + Math.floor(x + WIDE / 2);
  expect(country.land[at(0, 0)]).toBe(1);
  for (const [x, z] of [[20, 0], [0, 20], [-35, 0], [80, 80]] as const) expect(country.land[at(x, z)], `${x} ${z}`).toBe(0);
  expect(country.hue[at(0, 48)]).toBeLessThan(0.2);
  expect(country.hue[at(-23, 0)]).toBeGreaterThan(0.7);
});

describe('any moment of the history', () => {
  test('is lived again exactly, from whichever moment was kept', async () => {
    expect(truth.size).toBeGreaterThan(10);
    for (const [tick, lived] of truth) expect(trace(await from(tick)) === lived, `at ${tick}`).toBe(true);
  });

  test('is lived again exactly from what is kept on the server', async () => {
    const moment = (await all.before(5 * CHAPTER))!;
    const kept = await packed(moment);
    expect(await unpacked(kept)).toEqual(moment);
    expect(await unmapped(await mapped(country))).toEqual(country);
    const e = again(await unpacked(kept));
    const [tick, lived] = [...truth].at(-1)!;
    while (e.tick < tick) e.step();
    expect(trace(e) === lived).toBe(true);
  });

  test('can be visited twice: a visit changes nothing in what was kept', async () => {
    const [tick, lived] = [...truth].at(-1)!;
    for (let k = 0; k < 2; k++) {
      const e = await from(tick);
      expect(trace(e) === lived).toBe(true);
      for (let n = 0; n < 80; n++) e.step();
    }
  });

  test('is still near when many have been let go, also when they were kept now and then', async () => {
    for (const every of [CHAPTER, 3 * CHAPTER]) {
      let kept: number[] = [];
      for (let tick = every; tick <= 600_000; tick += every) kept = worth([...kept, tick]);
      expect(kept.length).toBeLessThanOrEqual(64);
      const gaps = kept.map((t, k) => t - (kept[k - 1] ?? 0));
      expect(Math.max(...gaps)).toBeLessThanOrEqual(600_000 / 15);
      expect(kept.at(-1)).toBe(600_000);
    }
  });

  test('is fetched once when only the server has it, and the one just left is at hand', async () => {
    const moment = (await all.before(3 * CHAPTER))!;
    const asked: number[] = [];
    const c = new Chronicle(async (tick) => (asked.push(tick), { ...moment, tick }));
    c.has(3 * CHAPTER);
    expect(await c.before(CHAPTER)).toBeNull();
    for (let k = 0; k < 2; k++) expect((await c.before(3 * CHAPTER + 10))!.tick).toBe(3 * CHAPTER);
    expect(asked).toEqual([3 * CHAPTER]);
    c.keep({ ...moment, tick: 3 * CHAPTER + 400 });
    expect((await c.before(3 * CHAPTER + 500))!.tick).toBe(3 * CHAPTER + 400);
  });

  test('is found among pages of any length, and old sights make room', () => {
    const c = new Chronicle();
    const page = all.pages.at(-1)!;
    const sight = (tick: number): Sight => ({ tick, all: new Float32Array(), plant: new Uint8Array() });
    for (const tick of [1000, 2000, 3000]) c.add({ page: { ...page, tick } });
    for (let tick = 3000 + EACH; tick <= 60_000; tick += EACH) c.add({ page: { ...page, tick }, sight: sight(tick) });
    for (const [at, found] of [[10, 1000], [1999, 1000], [2000, 2000], [3020, 3000], [3051, 3050], [1e9, 60_000]] as const) expect(c.page(at)!.tick).toBe(found);
    expect(c.sight(60_000)).toBeDefined();
    expect(c.sight(3050)).toBeUndefined();
  });
});

test('the first hunters come once, however often they are nearly gone', () => {
  const c = new Chronicle();
  for (const tick of [1000, 2000]) c.add({ page: { ...all.pages.at(-1)!, tick, marks: [{ what: 'hunters', tick }] } });
  expect(c.marks).toEqual([{ what: 'hunters', tick: 1000 }]);
});

test('the scenes one is taken to did happen, then and to them', () => {
  const [hunts, births] = [all.scenes.filter((s) => s.what === 'hunt'), all.scenes.filter((s) => s.what === 'birth')];
  expect(births.length).toBeGreaterThan(50);
  expect(hunts.length).toBeGreaterThan(2);
  for (const s of hunts) expect(struck.has(`${s.tick} ${s.who}`)).toBe(true);
  for (const s of births) expect(born.has(`${s.tick} ${s.who}`)).toBe(true);
  expect(all.scene('hunt', hunts[1]!.tick)).toBe(hunts[2]);
  expect(all.scene('hunt', Infinity)).toBe(hunts[0]);
});

test('what changed the island is remembered, and a chapter forgets none of it', () => {
  const came = all.marks.filter((m) => m.what === 'ashore');
  expect(came.map((m) => [m.tick, m.what === 'ashore' && m.line])).toEqual([[1, 1], [1, 2], [1500, 3]]);
  const last = all.pages.at(-1)!.census.lines;
  for (const line of [1, 2, 3]) expect(all.marks.some((m) => m.what === 'gone' && m.line === line)).toBe(!last[line]);
  const whole: Page = chapter(all.pages);
  expect(whole.marks).toEqual(all.marks);
  expect(whole.census).toEqual(all.pages.at(-1)!.census);
  expect(whole.scenes.map((s) => s.what)).toEqual(['hunt', 'birth']);
});

describe('a visit', () => {
  const arrive = async (tick: number): Promise<Visit> => {
    const v = new Visit(await from(tick - 2), tick, stride, all.keep);
    while (!v.arrive(() => 0, 1));
    return v;
  };
  const hunt = () => all.scenes.filter((s) => s.what === 'hunt').at(-1)!;

  test('moves everyone smoothly, and lives what was lived', async () => {
    const tick = [...truth.keys()].at(-2)!;
    const v = await arrive(tick - 40);
    expect(v.tick).toBe(tick - 40);
    let before = new Map([...v.seen].map(([id, s]) => [id, [s.x, s.y] as const]));
    while (v.island.tick < tick) {
      v.advance(0.1);
      for (const [id, s] of v.seen) {
        expect([s.x, s.y, s.phase, s.effort, s.bow, s.grown].every(Number.isFinite)).toBe(true);
        const was = before.get(id);
        if (was) expect(Math.hypot(s.x - was[0], s.y - was[1])).toBeLessThan(0.6); // a leap is the fastest there is
      }
      before = new Map([...v.seen].map(([id, s]) => [id, [s.x, s.y] as const]));
    }
    expect(trace(v.island) === truth.get(tick)).toBe(true);
  });

  test('shows a hunt: the chase, the leap, the fall and the meal', async () => {
    const { tick, who, lead } = hunt();
    const v = await arrive(tick - lead);
    const [moods, tense] = [new Set<string>(), new Set<boolean>()];
    let [up, prey, fallen] = [0, 0, false];
    while (v.tick < tick + 8) {
      v.advance(0.1);
      const s = v.seen.get(who)!;
      moods.add(s.mood);
      tense.add(v.tense(who));
      up = Math.max(up, s.up);
      if (v.tick < tick && s.mood === 'hunt') prey = s.about;
      fallen ||= (v.seen.get(prey)?.fallen ?? -1) >= 0;
    }
    expect([...moods]).toEqual(expect.arrayContaining(['hunt', 'feed']));
    expect(tense).toEqual(new Set([false, true]));
    expect(up).toBeGreaterThan(0.1);
    expect(fallen).toBe(true);
  });

  test('shows a birth: a small one, beside its parent, that grows', async () => {
    const { tick, who } = all.scenes.filter((s) => s.what === 'birth').at(-3)!;
    const v = await arrive(tick - 5);
    const child = (): [number, { grown: number; x: number; y: number }] | undefined => [...v.seen].find(([, s]) => s.animal.parent === who && s.animal.born === tick);
    expect(child()).toBeUndefined();
    while (v.tick < tick + 1) v.advance(0.25);
    const [id, s] = child()!;
    const parent = v.seen.get(who)!;
    expect(s.grown).toBeLessThan(0.1);
    expect(Math.hypot(s.x - parent.x, s.y - parent.y)).toBeLessThan(2);
    for (let k = 0; k < 40; k++) v.advance(0.5);
    const later = v.seen.get(id);
    if (later) expect(later.grown).toBeGreaterThan(0.2);
  });
});

test('whoever lies there is still of a kind that is known, though it was the last of it', () => {
  const e = again(null);
  while (e.tick < 240) e.step();
  const v = new Visit(e, 242, stride);
  while (!v.arrive(() => 0, 1));
  for (const a of e.animals) if (a.line === 1) a.age = a.span; // all of a family at once
  while (v.tick < 256) {
    v.advance(0.5);
    for (const s of v.seen.values()) expect(v.kinds.get(s.animal.kind)).toBeDefined();
  }
  expect([...v.seen.values()].some((s) => s.fallen >= 0 && s.animal.line === 1)).toBe(true);
  expect([...e.kinds.values()].some((k) => k.line === 1)).toBe(false);
});

const walkers = founders.filter((f) => !f.creature.afloat).map((f) => [f.name, f.creature as unknown as Creature] as const);
describe('bodies', () => {
  test.each(walkers)('%s walks forwards in a beat that has no seam, and so do those who branch off', (_, creature) => {
    const own = embody({ creature, young: null });
    const next = embody({ creature, young: 977 });
    expect(own.creature).toEqual(creature);
    expect(next.creature).not.toEqual(creature);
    expect([next.creature.skin, next.creature.grain]).toEqual([creature.skin, creature.grain]);
    for (const { gait } of [own, next]) {
      const width = gait.rings * 12;
      expect(gait.poses).toHaveLength((FRAMES + 1) * width);
      expect(gait.poses.every(Number.isFinite)).toBe(true);
      expect(gait.stride).toBeGreaterThan(0.05);
      const step = (f: number): number => Math.max(...Array.from({ length: width }, (_, i) => Math.abs(gait.poses[f * width + i]! - gait.poses[((f + 1) % FRAMES) * width + i]!)));
      const steps = Array.from({ length: FRAMES }, (_, f) => step(f));
      expect(steps.at(-1)!).toBeLessThan(2 * Math.max(...steps.slice(0, -1)));
    }
  });

  test('a new kind has the body of the one it comes from until its own is bred, always the same one', async () => {
    const kinds = new Map<number, Kind>([[1, 0], [2, 1]].map(([id, of]) => [id!, { id: id!, of: of!, line: 1, first: Float64Array.from(like({})), from: 1 }]));
    const [, pip] = walkers.at(-1)!;
    const of = async (): Promise<Creature> => {
      const all = new Bodies(SEED, () => pip);
      expect(all.wear(1, kinds)).toBeNull();
      await all.body(1, kinds);
      expect(all.wear(2, kinds)).toBe(1);
      const { creature } = await all.body(2, kinds);
      expect(all.wear(2, kinds)).toBe(2);
      return creature;
    };
    expect(await of()).toEqual(await of());
  });

  test('what a creature is made of says how it lives: pale ones on sand, hunters quicker and sharper-eyed', () => {
    for (const [, creature] of walkers) {
      const body = grow(creature);
      const [pale, dark, hunter] = [traits(body, 0.6, false), traits(body, 0.28, false), traits(body, 0.28, true)];
      expect(pale[G.taste]).toBeLessThan(dark[G.taste]!);
      for (const g of [G.diet, G.speed, G.sight]) expect(hunter[g]).toBeGreaterThan(dark[g]!);
      expect(hunter.every((v) => v >= 0 && v <= 1 && Math.fround(v) === v)).toBe(true);
    }
  });

  test('coats go from sand to rock, and a skin is left as it is until the genes change it', () => {
    const light = [0, 0.25, 0.5, 0.75, 1].map((v) => coatOf(v).reduce((a, b) => a + b));
    expect(light).toEqual([...light].sort((a, b) => b - a));
    const [sand, rock] = [like({ coat: 0.15 }), like({ coat: 0.85 })].map((g) => Float64Array.from(g)) as [Float64Array, Float64Array];
    expect(shadeOf(sand, sand)).toEqual([1, 1, 1]);
    expect(Math.max(...shadeOf(rock, sand))).toBeLessThan(1);
    expect(Math.min(...shadeOf(sand, rock))).toBeGreaterThan(1);
  });
});
