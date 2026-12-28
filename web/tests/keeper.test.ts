// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What is lived is kept on the server, once, in order, and also when the server could not be reached for a while.
import { describe, expect, test } from 'vitest';
import { type Beast, type Dress, type Lives, Refusal } from '../src/api';
import founders from '../src/creatures/founders.json';
import { type Creature, genesOf } from '../src/creatures/genes';
import { CHAPTER, live, type Lived } from '../src/ecosystem/chronicle';
import { keepLine } from '../src/ecosystem/near/descent';
import { Ecosystem } from '../src/ecosystem/ecosystem';
import { Keeper, recall, type Server, type Settled } from '../src/ecosystem/near/keeper';
import { OwnWeaver } from '../src/ecosystem/near/weaver';
import type { Cloth } from '../src/creatures/garden';
import { PHOTO } from '../src/photo';
import { country, three } from './somewhere';

const cloth = (id: string, tree: Cloth['tree'] = 0.5): Cloth => ({ id, name: id, formula: id, tree, photos: [], urls: [] });
const landings = three().slice(0, 2).map((l): Settled => ({ ...l, creature: `creature ${l.line}` }));
const some: Lived[] = [];
for (const lived of live(new Ecosystem(1, country, landings))) {
  some.push(structuredClone(lived));
  if (lived.page.tick >= 3 * CHAPTER) break;
}

const SKIN: Dress = { image: 'worn' }; // what each wore when it came

function server() {
  const said: string[] = [];
  const all = { land: undefined as Parameters<Server['landed']>[0]['land'], landings: [] as Lives['landings'], chapters: [] as { tick: number; page: object }[], last: undefined as Parameters<Server['lived']>[0]['last'] | undefined, moments: [] as number[], coats: [] as Lives['coats'], worn: [] as number[] };
  const it = { said, all, refuses: null as string | null };
  const check = (known: number): void => {
    if (it.refuses) throw new Refusal(it.refuses);
    if (known !== all.landings.length) throw new Refusal('life_elsewhere');
  };
  const s: Server = {
    landed: async ({ known, land, landings }) => {
      check(known);
      all.land ??= land;
      all.landings.push(...landings.map((l) => ({ ...l, skin: SKIN })));
      said.push('landed');
    },
    lived: async ({ known, chapters, last, moments }) => {
      check(known);
      all.chapters.push(...chapters);
      Object.assign(all, { last, moments });
      said.push(chapters.map((c) => c.tick).join());
    },
    chosen: async ({ known, kind }) => {
      check(known);
      all.worn.push(kind);
      said.push(`coat ${kind}`);
    },
  };
  return { ...it, it, s };
}

function keeper(s: Server, kept: ConstructorParameters<typeof Keeper>[0] = { landings: [], moments: [] }) {
  const time = { now: 0 };
  const troubles: (string | null)[] = [];
  return { k: new Keeper(kept, 1, (r) => troubles.push(r && r.code), s, () => time.now), time, troubles };
}

test('what most of a line has become is told once, with all it descends from', () => {
  const told = some.flatMap((l) => l.kinds.map((k) => k.id));
  const all = new Map(some.flatMap((l) => l.kinds.map((k) => [k.id, k] as const)));
  for (const { page } of some)
    for (const [line, { kind, of, many }] of Object.entries(page.census.skins)) {
      expect(all.get(kind)).toMatchObject({ of, line: Number(line) });
      expect(many).toBeLessThanOrEqual(page.census.lines[Number(line)]!);
      for (let k = all.get(kind)!; k.of; ) expect((k = all.get(k.of)!)).toBeDefined();
    }
  const leaders = new Set(some.flatMap(({ page }) => Object.values(page.census.skins).map((s) => s.kind)));
  for (const kind of leaders) expect(some.filter((l) => l.kinds[0]?.id === kind).length).toBeLessThanOrEqual(1);
  expect(told.length).toBeGreaterThan(0);
});

describe('what is lived', () => {
  test('is found again whole: who came, the pages, and the moment to go on from', async () => {
    const { s, said, all } = server();
    const { k } = keeper(s);
    await k.landed(landings, country);
    for (const l of some) k.lived(l);
    await k.flush();
    expect(said).toEqual(['landed', '1000,2000,3000']);
    const kept = await recall({ ...all, land: all.land! });
    expect(kept.country).toEqual(country);
    expect(kept.landings).toEqual(landings.map((l) => ({ ...l, skin: SKIN })));
    expect(kept.pages.map((p) => p.tick)).toEqual([1000, 2000, 3000]);
    expect(kept.last).toEqual(some.at(-1)!.moment);
    expect(kept.moments).toEqual([3000]);
  });

  test('is sent now and then, not at every page', async () => {
    const { s, said } = server();
    const { k, time } = keeper(s, { landings, moments: [] });
    for (const l of some) {
      time.now += 400; // a chapter takes eight seconds
      k.lived(l);
    }
    expect(said).toEqual([]);
    expect(time.now).toBe(24_000);
  });

  test('waits when the server cannot be reached, and those who came go first', async () => {
    const { s, it, said } = server();
    const { k, troubles } = keeper(s);
    it.refuses = 'unreachable';
    await k.landed(landings, country);
    for (const l of some.slice(0, 20)) k.lived(l);
    await k.flush();
    expect(troubles).toEqual(['unreachable', 'unreachable']);
    it.refuses = null;
    await k.flush();
    expect(said).toEqual(['landed', '1000']);
    expect(troubles.at(-1)).toBeNull();
    await k.flush();
    expect(said).toHaveLength(2); // nothing twice
  });

  test('is not mixed with what was lived on another screen', async () => {
    const { s, all } = server();
    const { k, troubles } = keeper(s);
    all.landings.push({ ...landings[0]!, genes: [], skin: SKIN });
    await k.landed(landings, country);
    expect(troubles).toEqual(['life_elsewhere']);
    expect(all.landings).toHaveLength(1);
  });
});

describe('what a new kind wears', () => {
  const own = cloth('Scales');
  const image = { formula: 'young', tree: 0.25 };
  const weaver = (coats: Lives['coats'] = [], young = async () => [image, image]) => {
    const { s, said } = server();
    const { k } = keeper(s);
    return { k, said, w: new OwnWeaver(coats, k, { young, brought: async (kind) => (said.push(`home ${kind}`), { image: `image ${kind}` }), home: async (kind, name, { generations, hunts }) => (said.push(`${name}, ${kind}, ${generations}, ${hunts}`), { image: `kept ${kind}` }) }) };
  };

  test('is remembered after those who came, and comes home as an image of one’s own', async () => {
    const { k, w, said } = weaver();
    void k.landed(landings, country);
    const [one] = await w.young(7, own, 1);
    expect(one).toEqual({ ...own, ...image, id: 'coat 7' });
    w.chosen({ id: 7, line: 1, from: 300 }, one!);
    expect(await w.home(one!, { own: 'Scales' })).toEqual({ image: 'image 7' });
    expect(await w.bring(one!, 'Moss', { generations: 12, hunts: true })).toBe('kept 7');
    expect(said).toEqual(['landed', 'coat 7', 'home 7', 'Moss, 7, 12, true']);
    expect(await w.home(own, { own: 'Scales' })).toEqual({ own: 'Scales' });
  });
  test('is what it chose the first time', () => {
    const { w } = weaver([{ kind: 7, line: 1, image }]);
    expect(w.worn(7, own)).toMatchObject(image);
    expect(w.worn(8, own)).toBeUndefined();
  });
  test('is what it had, where that is a photo or the server is out of reach', async () => {
    expect(await weaver().w.young(7, cloth('photo', PHOTO), 1)).toEqual([]);
    const away = async (): Promise<never> => Promise.reject(new Refusal('unreachable'));
    expect(await weaver([], away).w.young(7, own, 1)).toEqual([]);
  });
});

test('a life nobody began is found empty', async () => {
  expect(await recall({ landings: [], chapters: [], moments: [], coats: [] })).toEqual({ landings: [], pages: [], moments: [], last: null, coats: [] });
});

test('an animal goes to the menagerie with the kinds it descends from, each once', async () => {
  const [a, b, c] = founders.map((f) => f.creature as unknown as Creature) as [Creature, Creature, Creature];
  const beast = (id: string, creature: Creature, more: Partial<Beast> = {}): Beast => ({ id, genes: genesOf(creature), name: id, skin: { own: 'Scales' }, parents: [], kept: true, ...more });
  const beasts = [beast('Pip', a, { founder: 'Pip' })];
  const changed: string[] = [];
  const its = {
    bear: async (n: Omit<Beast, 'id'>) => {
      const made = { ...n, id: n.name };
      beasts.push(made);
      return made;
    },
    changeCreature: async (id: string) => void changed.push(id),
  };
  const call = async (some: { seed: number; skin: Cloth }[]): Promise<string[]> => some.map((k) => `Jade twig ${k.seed}`);
  const [scales, young] = [cloth('Scales'), cloth('coat 12')];
  const line = [{ kind: 7, creature: b, skin: scales }, { kind: 12, creature: c, skin: young }];
  const home = async (skin: Cloth, first: Dress): Promise<Dress> => (skin === young ? { image: 'grown' } : first);
  const kept = await keepLine(beasts[0]!, line, beasts, call, home, its);
  expect(kept).toMatchObject({ name: 'Jade twig 12', parents: ['Jade twig 7'], kept: true, skin: { image: 'grown' } });
  expect(beasts.find((x) => x.name === 'Jade twig 7')).toMatchObject({ parents: ['Pip'], kept: false, skin: { own: 'Scales' } });
  await keepLine(beasts[0]!, line, beasts, call, home, its);
  expect(beasts).toHaveLength(3);
  expect(changed).toEqual([]);
  expect(await keepLine(beasts[0]!, line.slice(0, 1), beasts, call, home, its)).toMatchObject({ id: 'Jade twig 7', kept: true });
  expect(changed).toEqual(['Jade twig 7']);
});
