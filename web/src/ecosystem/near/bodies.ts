// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How each kind of animal looks. Those that came ashore have the body and the skin of their creature; a kind that branches off
// has both bred from the kind it descends from, those that suit its genes best among several. Nothing here draws.
import type { Creature, Part } from '../../creatures/genes';
import { type Body, grow } from '../../creatures/growth';
import { Hands } from '../../creatures/hands';
import { chance } from '../../creatures/exact';
import { conceive, raise } from '../../creatures/nursery';
import type { Cloth } from '../../creatures/garden';
import type { Kind } from '../ecosystem';
import { clamp, G } from '../genes';
import BodyWorker from './body.worker?worker';
import { type Look, unlikeGenes, type Weaver } from './coats';
import { type Gait, learn } from './gait';

export type Embodied = { creature: Creature; gait: Gait };
/** What the genes of a kind have become, against those of the kind it comes from. */
export type Drift = Record<'diet' | 'speed' | 'sight', number>;
/** A creature itself, or the young one that suits such a drift best among those that come from such a chance. */
export type Wish = { creature: Creature; young: { chance: number; drift: Drift } | null };
const UNLIKE = 0.5; // how much a new kind may differ from the last
const LITTER = 160; // conceived, of which the first to suit it and to walk is born

const legs = ({ limbs, length }: Part): number => {
  const long = limbs.filter(({ part }) => !part.eye && !part.hard).map(({ part }) => part.length);
  return long.length ? Math.max(...long) / length : 0;
};
const eyes = (body: Body): number => body.eyes.reduce((sum, e) => sum + e.size, 0) / body.size;
/** What a body says of how one lives: teeth for its prey, long legs and a quick pace to run, large eyes to see far. */
const says = (c: Creature): Drift => ({ diet: c.mouth.bite, speed: 0.4 * c.pace + 0.15 * legs(c.trunk), sight: 4 * eyes(grow(c)) });

export function embody({ creature, young }: Wish): Embodied {
  if (!young) return { creature, gait: learn(creature) };
  const was = says(creature);
  const c = chance(young.chance);
  const litter = Array.from({ length: LITTER }, () => conceive({ parents: [creature], much: UNLIKE, skins: 1 }, c)).flatMap((child) => {
    if (!child) return [];
    const is = says(child);
    return [{ child: { ...child, skin: creature.skin, grain: creature.grain }, off: Math.hypot(...(Object.keys(was) as (keyof Drift)[]).map((g) => is[g] - was[g] - young.drift[g])) }];
  });
  const own = raise([creature], litter.sort((a, b) => a.off - b.off).map(({ child }) => child)).creature;
  return { creature: own, gait: learn(own) };
}

let hands: Hands<Wish, Embodied> | undefined;
const work = (): Hands<Wish, Embodied> => (hands ??= new Hands(() => new BodyWorker(), embody));

/** A kind as it is seen: its body, its skin, and how that skin looks on it. */
export type Dressed = Embodied & { skin: Cloth; look: Look };
export type Eye = {
  /** Some images as they look on a body where they are repeated so many times. */
  looks: (skins: readonly Cloth[], grain: number) => Look[];
  /** One of them will be worn. */
  ready: (skin: Cloth) => Promise<void>;
};

/** How the kinds of an island look. One that is not ready yet is stood in for by the kind it comes from. */
export class Bodies {
  private asked = new Map<number, Promise<Dressed>>();
  private ready = new Map<number, Dressed>();

  /** `ancestor` is the creature that a line descends from, and what it wears. */
  constructor(private readonly seed: number, private readonly ancestor: (line: number) => { creature: Creature; skin: Cloth }, private readonly eye: Eye, private readonly weaver: Weaver) {}

  /** The kind whose body it has for now, among those that are known. */
  wear(kind: number, kinds: ReadonlyMap<number, Kind>): number | null {
    void this.body(kind, kinds);
    for (let k = kinds.get(kind); k; k = kinds.get(k.of)) if (this.ready.has(k.id)) return k.id;
    return null;
  }

  body(kind: number, kinds: ReadonlyMap<number, Kind>): Promise<Dressed> {
    let asked = this.asked.get(kind);
    if (!asked) {
      this.asked.set(kind, (asked = this.make(kinds.get(kind)!, kinds)));
      void asked.then((made) => this.ready.set(kind, made));
    }
    return asked;
  }
  made = (kind: number): Dressed | undefined => this.ready.get(kind);

  private async make(kind: Kind, kinds: ReadonlyMap<number, Kind>): Promise<Dressed> {
    if (!kind.of) {
      const { creature, skin } = this.ancestor(kind.line);
      return { ...(await work().ask({ creature, young: null })), ...(await this.worn(skin, creature.grain)) };
    }
    const before = kinds.get(kind.of)!.first; // it may be gone from the island by the time its body is known
    const parent = await this.body(kind.of, kinds);
    const chance = Math.abs(Math.imul(this.seed ^ kind.id, 0x9e3779b1));
    const drift = { diet: 0, speed: 0, sight: 0 };
    for (const g of Object.keys(drift) as (keyof Drift)[]) drift[g] = kind.first[G[g]]! - before[G[g]]!;
    const [embodied, dress] = await Promise.all([work().ask({ creature: parent.creature, young: { chance, drift } }), this.dress(kind, parent, chance)]);
    return { ...embodied, ...dress };
  }

  private async dress(kind: Kind, { skin, look, creature: { grain } }: Dressed, chance: number): Promise<Pick<Dressed, 'skin' | 'look'>> {
    const known = this.weaver.worn(kind.id, skin);
    if (known) return this.worn(known, grain);
    const young = await this.weaver.young(kind.id, skin, chance);
    if (!young.length) return { skin, look };
    const off = this.eye.looks(young, grain).map((l) => unlikeGenes(l, kind.first));
    const best = young[off.indexOf(Math.min(...off))]!;
    this.weaver.chosen(kind, best);
    return this.worn(best, grain);
  }
  private async worn(skin: Cloth, grain: number): Promise<Pick<Dressed, 'skin' | 'look'>> {
    await this.eye.ready(skin);
    return { skin, look: this.eye.looks([skin], grain)[0]! };
  }
}

/** Metres from end to end, for a mass and how much of its growth is done. */
export const lengthOf = (m: number, grown: number): number => 1.25 * Math.cbrt(m) * (0.36 + 0.64 * grown);

/** What it takes to come ashore, read from a creature: its size, the pace of its muscles, its eyes and the look of its skin. The
 * rest is the same for all, and what becomes of it is for the island to say. */
export function traits(body: Body, look: Look, hunts: boolean): number[] {
  const genes = {
    diet: hunts ? 0.9 : 0.12, size: clamp((body.size - 1) / 8, 0.05, 0.5), speed: clamp(0.4 * body.pace, 0.15, 0.5) + (hunts ? 0.25 : 0), sight: clamp(eyes(body) * 4, 0.12, 0.5) + (hunts ? 0.25 : 0), view: hunts ? 0.6 : 0.3,
    fear: 0.2, apart: 0.1, along: 0.5, together: 0.5, ...look, hide: 0.1, gift: 0.4, taste: look.coat,
  } satisfies Record<keyof typeof G, number>;
  return Object.keys(G).map((g) => Math.fround(genes[g as keyof typeof G]));
}
