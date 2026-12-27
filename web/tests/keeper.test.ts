// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What is lived is kept on the server, once, in order, and also when the server could not be reached for a while.
import { describe, expect, test } from 'vitest';
import { type Ashore, type Beast, Refusal } from '../src/api';
import founders from '../src/creatures/founders.json';
import { type Creature, genesOf } from '../src/creatures/genes';
import { CHAPTER, live, type Lived } from '../src/ecosystem/chronicle';
import { keepLine } from '../src/ecosystem/near/descent';
import { Ecosystem } from '../src/ecosystem/ecosystem';
import { Keeper, recall, type Server, type Settled } from '../src/ecosystem/near/keeper';
import { country, three } from './somewhere';

const landings = three().slice(0, 2).map((l): Settled => ({ ...l, creature: `creature ${l.line}` }));
const some: Lived[] = [];
for (const lived of live(new Ecosystem(1, country, landings))) {
  some.push(structuredClone(lived));
  if (lived.page.tick >= 3 * CHAPTER) break;
}

function server() {
  const said: string[] = [];
  const all = { land: undefined as Parameters<Server['landed']>[0]['land'], landings: [] as Ashore[], chapters: [] as { tick: number; page: object }[], last: undefined as Parameters<Server['lived']>[0]['last'] | undefined, moments: [] as number[] };
  const it = { said, all, refuses: null as string | null };
  const check = (known: number): void => {
    if (it.refuses) throw new Refusal(it.refuses);
    if (known !== all.landings.length) throw new Refusal('life_elsewhere');
  };
  const s: Server = {
    landed: async ({ known, land, landings }) => {
      check(known);
      all.land ??= land;
      all.landings.push(...landings);
      said.push('landed');
    },
    lived: async ({ known, chapters, last, moments }) => {
      check(known);
      all.chapters.push(...chapters);
      Object.assign(all, { last, moments });
      said.push(chapters.map((c) => c.tick).join());
    },
  };
  return { ...it, it, s };
}

function keeper(s: Server, kept: { landings: Settled[]; moments: number[] } = { landings: [], moments: [] }) {
  const time = { now: 0 };
  const troubles: (string | null)[] = [];
  return { k: new Keeper(kept, 1, (r) => troubles.push(r && r.code), s, () => time.now), time, troubles };
}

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
    expect(kept.landings).toEqual(landings);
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
    all.landings.push({ ...landings[0]!, genes: [] });
    await k.landed(landings, country);
    expect(troubles).toEqual(['life_elsewhere']);
    expect(all.landings).toHaveLength(1);
  });
});

test('a life nobody began is found empty', async () => {
  expect(await recall({ landings: [], chapters: [], moments: [] })).toEqual({ landings: [], pages: [], moments: [], last: null });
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
  const call = async (some: { seed: number }[]): Promise<string[]> => some.map((k) => `Jade twig ${k.seed}`);
  const line = [{ kind: 7, creature: b }, { kind: 12, creature: c }];
  const kept = await keepLine(beasts[0]!, line, beasts, call, its);
  expect(kept).toMatchObject({ name: 'Jade twig 12', parents: ['Jade twig 7'], kept: true });
  expect(beasts.find((x) => x.name === 'Jade twig 7')).toMatchObject({ parents: ['Pip'], kept: false, skin: { own: 'Scales' } });
  await keepLine(beasts[0]!, line, beasts, call, its);
  expect(beasts).toHaveLength(3);
  expect(changed).toEqual([]);
  expect(await keepLine(beasts[0]!, line.slice(0, 1), beasts, call, its)).toMatchObject({ id: 'Jade twig 7', kept: true });
  expect(changed).toEqual(['Jade twig 7']);
});
