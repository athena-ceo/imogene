// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The body of each kind of animal. Those that came ashore have the body of their creature; a kind that branches off has one
// bred from the kind it descends from, always the same one for the same history. Nothing here draws.
import type { Creature } from '../../creatures/genes';
import type { Body } from '../../creatures/growth';
import { Hands } from '../../creatures/hands';
import { serve } from '../../creatures/nursery';
import type { Kind } from '../ecosystem';
import { G, type Genome } from '../genes';
import BodyWorker from './body.worker?worker';
import { type Gait, learn } from './gait';

export type Embodied = { creature: Creature; gait: Gait };
export type Wish = { creature: Creature; young: number | null }; // a creature itself, or the young one that comes from such a chance
const UNLIKE = 0.5; // how much a new kind may differ from the last

export function embody({ creature, young }: Wish): Embodied {
  const own = young === null ? creature : { ...serve({ kind: 'child', parents: [creature], seed: young, much: UNLIKE, skins: 1 }).creature, skin: creature.skin, grain: creature.grain };
  return { creature: own, gait: learn(own) };
}

let hands: Hands<Wish, Embodied> | undefined;
const work = (): Hands<Wish, Embodied> => (hands ??= new Hands(() => new BodyWorker(), embody));

/** The bodies of an island. One that is not ready yet is stood in for by that of the kind it comes from. */
export class Bodies {
  private asked = new Map<number, Promise<Embodied>>();
  private ready = new Map<number, Embodied>();

  /** `ancestor` is the creature that a line descends from. */
  constructor(private readonly seed: number, private readonly ancestor: (line: number) => Creature) {}

  /** The kind whose body it has for now, among those that are known. */
  wear(kind: number, kinds: ReadonlyMap<number, Kind>): number | null {
    void this.body(kind, kinds);
    for (let k = kinds.get(kind); k; k = kinds.get(k.of)) if (this.ready.has(k.id)) return k.id;
    return null;
  }

  body(kind: number, kinds: ReadonlyMap<number, Kind>): Promise<Embodied> {
    let asked = this.asked.get(kind);
    if (!asked) {
      const { of, line } = kinds.get(kind)!;
      asked = of ? this.body(of, kinds).then(({ creature }) => work().ask({ creature, young: Math.abs(Math.imul(this.seed ^ kind, 0x9e3779b1)) })) : work().ask({ creature: this.ancestor(line), young: null });
      this.asked.set(kind, asked);
      void asked.then((made) => this.ready.set(kind, made));
    }
    return asked;
  }
  gait = (kind: number): Gait | undefined => this.ready.get(kind)?.gait;
}

/** Metres from end to end, for a mass and how much of its growth is done. */
export const lengthOf = (m: number, grown: number): number => 1.25 * Math.cbrt(m) * (0.36 + 0.64 * grown);

/** The colour of the ground it is hard to see on, from pale sand to dark rock. */
const COATS = [[0.12, 0.8, 0.56, 0.4], [0.5, 0.33, 0.42, 0.27], [0.88, 0.17, 0.15, 0.24]] as const;
export function coatOf(v: number): [number, number, number] {
  const [a, b] = v < 0.5 ? [COATS[0], COATS[1]] : [COATS[1], COATS[2]];
  const t = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((k) => a[k]! + (b[k]! - a[k]!) * t) as [number, number, number];
}
/** What its genes have made of the skin its line came ashore with: how much of each colour, 1 being as it was. */
export function shadeOf(genes: Genome, first: Genome): [number, number, number] {
  const [now, was] = [coatOf(genes[G.coat]!), coatOf(first[G.coat]!)];
  return now.map((v, k) => Math.min(2.2, Math.max(0.3, (v + 0.12) / (was[k]! + 0.12)))) as [number, number, number];
}

const [DARK, PALE] = [0.28, 0.6]; // how light images are, for the most part

/** What it takes to come ashore, read from a creature: its size, the pace of its muscles, its eyes and how pale its skin is. The
 * rest is the same for all, and what becomes of it is for the island to say. */
export function traits(body: Body, light: number, hunts: boolean): number[] {
  const eyes = body.eyes.reduce((sum, e) => sum + e.size, 0) / body.size;
  const within = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));
  const home = within(0.88 - (0.76 * (light - DARK)) / (PALE - DARK), 0.12, 0.88); // it is at home on ground as pale as itself, and hard to see there
  const genes = {
    diet: hunts ? 0.9 : 0.12, size: within((body.size - 1) / 8, 0.05, 0.5), speed: within(0.4 * body.pace, 0.15, 0.5) + (hunts ? 0.25 : 0), sight: within(eyes * 4, 0.12, 0.5) + (hunts ? 0.25 : 0), view: hunts ? 0.6 : 0.3,
    fear: 0.2, apart: 0.1, along: 0.5, together: 0.5, coat: home, hide: 0.1, gift: 0.4, taste: home,
  } satisfies Record<keyof typeof G, number>;
  return Object.keys(G).map((g) => Math.fround(genes[g as keyof typeof G]));
}
