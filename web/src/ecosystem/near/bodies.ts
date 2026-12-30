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
import { type Hide, hides } from './hide';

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

/** Ready to be drawn. */
type Finished = Embodied & { hides: Hide[] };
export function finish(wish: Wish): Finished {
  const made = embody(wish);
  return { ...made, hides: hides(made.gait.body) };
}

let hands: Hands<Wish, Finished> | undefined;
const work = (): Hands<Wish, Finished> => (hands ??= new Hands(() => new BodyWorker(), finish));

/** The skin of a kind, and how it looks on its body. */
type Worn = { skin: Cloth; look: Look };
/** A kind as it is seen. */
export type Dressed = Finished & Worn;
export type Eye = {
  /** Some images as they look on a body where they are repeated so many times. */
  looks: (skins: readonly Cloth[], grain: number) => Look[];
  /** One of them will be worn. */
  ready: (skin: Cloth) => Promise<void>;
};

/** Something of each kind, made once. */
class Made<T> {
  private asked = new Map<number, Promise<T>>();
  private made = new Map<number, T>();
  constructor(private readonly make: (kind: Kind, kinds: ReadonlyMap<number, Kind>) => Promise<T>) {}

  ask(kind: number, kinds: ReadonlyMap<number, Kind>): Promise<T> {
    let asked = this.asked.get(kind);
    if (!asked) {
      this.asked.set(kind, (asked = this.make(kinds.get(kind)!, kinds)));
      void asked.then((made) => this.made.set(kind, made));
    }
    return asked;
  }
  get = (kind: number): T | undefined => this.made.get(kind);
}

/** How the kinds of an island look. One that is not ready yet is stood in for by the kind it comes from. */
export class Bodies {
  private bodies = new Made<Dressed>((kind, kinds) => this.embody(kind, kinds));
  private skins = new Made<Worn>((kind, kinds) => this.dress(kind, kinds));

  /** `ancestor` is the creature that a line descends from, and what it wears. */
  constructor(private readonly seed: number, private readonly ancestor: (line: number) => { creature: Creature; skin: Cloth }, private readonly eye: Eye, private readonly weaver: Weaver) {}

  /** The kind whose body it has for now, among those that are known. */
  wear(kind: number, kinds: ReadonlyMap<number, Kind>): number | null {
    void this.body(kind, kinds);
    for (let k = kinds.get(kind); k; k = kinds.get(k.of)) if (this.made(k.id)) return k.id;
    return null;
  }
  body = (kind: number, kinds: ReadonlyMap<number, Kind>): Promise<Dressed> => this.bodies.ask(kind, kinds);
  made = (kind: number): Dressed | undefined => this.bodies.get(kind);

  /** What a kind wears can be known without its body, for whoever only sees the island from above. */
  skin = (kind: number, kinds: ReadonlyMap<number, Kind>): Promise<Worn> => this.skins.ask(kind, kinds);
  /** What it wears, if that is known by now, here or from another time. */
  worn = (kind: number, line: number): Cloth | undefined => this.skins.get(kind)?.skin ?? this.weaver.worn(kind, this.ancestor(line).skin);

  private chance = (kind: Kind): number => Math.abs(Math.imul(this.seed ^ kind.id, 0x9e3779b1));

  private async embody(kind: Kind, kinds: ReadonlyMap<number, Kind>): Promise<Dressed> {
    const [embodied, worn] = await Promise.all([this.wish(kind, kinds).then((w) => work().ask(w)), this.skin(kind.id, kinds)]);
    await this.eye.ready(worn.skin);
    return { ...embodied, ...worn };
  }
  private async wish(kind: Kind, kinds: ReadonlyMap<number, Kind>): Promise<Wish> {
    if (!kind.of) return { creature: this.ancestor(kind.line).creature, young: null };
    const before = kinds.get(kind.of)!.first; // it may be gone from the island by the time its body is known
    const { creature } = await this.body(kind.of, kinds);
    const drift = { diet: 0, speed: 0, sight: 0 };
    for (const g of Object.keys(drift) as (keyof Drift)[]) drift[g] = kind.first[G[g]]! - before[G[g]]!;
    return { creature, young: { chance: this.chance(kind), drift } };
  }

  private async dress(kind: Kind, kinds: ReadonlyMap<number, Kind>): Promise<Worn> {
    const { skin: first, creature: { grain } } = this.ancestor(kind.line); // an image is repeated as often on all its descendants
    const seen = (skin: Cloth): Worn => ({ skin, look: this.eye.looks([skin], grain)[0]! });
    if (!kind.of) return seen(first);
    const parent = await this.skin(kind.of, kinds);
    const known = this.weaver.worn(kind.id, parent.skin);
    if (known) return seen(known);
    const young = await this.weaver.young(kind.id, parent.skin, this.chance(kind));
    if (!young.length) return parent;
    const off = this.eye.looks(young, grain).map((l) => unlikeGenes(l, kind.first));
    const best = young[off.indexOf(Math.min(...off))]!;
    this.weaver.chosen(kind, best);
    return seen(best);
  }
}

/** Metres from end to end, for a mass and how much of its growth is done. */
export { lengthOf } from './visit';

/** What it takes to come ashore, read from a creature: its size, the pace of its muscles, its eyes and the look of its skin. The
 * rest is the same for all, and what becomes of it is for the island to say. */
export function traits(body: Body, look: Look, hunts: boolean): number[] {
  const genes = {
    diet: hunts ? 0.9 : 0.12, size: clamp((body.size - 1) / 8, 0.05, 0.5), speed: clamp(0.4 * body.pace, 0.15, 0.5) + (hunts ? 0.25 : 0), sight: clamp(eyes(body) * 4, 0.12, 0.5) + (hunts ? 0.25 : 0), view: hunts ? 0.6 : 0.3,
    fear: 0.2, apart: 0.1, along: 0.5, together: 0.5, ...look, hide: 0.1, gift: 0.4, taste: look.coat,
  } satisfies Record<keyof typeof G, number>;
  return Object.keys(G).map((g) => Math.fround(genes[g as keyof typeof G]));
}
