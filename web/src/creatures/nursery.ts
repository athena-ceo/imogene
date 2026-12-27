// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where creatures are bred and given their flesh, away from the page, which goes on moving meanwhile.
import { chance } from './exact';
import { type Flesh, flesh } from './flesh';
import { Hands } from './hands';
import { type Creature, mate, mutate, unlike } from './genes';
import { grow } from './growth';
import type { Level } from './life';
import { trial } from './trial';

export type Wish = { kind: 'flesh'; creature: Creature } | { kind: 'child'; parents: Creature[]; seed: number; much: number; skins: number };
export type Born = { creature: Creature; flesh: Flesh; way: Level; tried: number };
const TRIES = 40;
const SECONDS = 6;
const ENOUGH = 0.45; // of what its parent can do

/** One child that can move, though less well perhaps than its parents, and does not look the same. */
export function serve(wish: Wish): Born {
  if (wish.kind === 'flesh') return { creature: wish.creature, flesh: flesh(grow(wish.creature)), way: trial(wish.creature, SECONDS).way, tried: 0 };
  const c = chance(wish.seed);
  const [a, b] = wish.parents as [Creature, Creature?];
  const known = wish.parents.map((p) => trial(p, SECONDS));
  const floor = Math.min(...known.map((k) => k.able)) * ENOUGH;
  let best = { creature: a, able: 0, way: known[0]!.way }; // a twin, if no child of theirs can move
  let tried = 0;
  while (tried < TRIES) {
    tried++;
    const child = b ? mutate(mate(...((c() < 0.5 ? [a, b] : [b, a]) as [Creature, Creature]), c), c, wish.skins, wish.much * 0.5) : mutate(a, c, wish.skins, wish.much);
    // another skin does not make it another creature: counted here, it would be inherited less often than not
    if (wish.parents.some((p) => unlike(p, { ...child, skin: p.skin }) < 0.3 + wish.much * 0.6)) continue;
    const { able, way } = trial(child, SECONDS);
    if (able > best.able) best = { creature: child, able, way };
    if (able >= floor && able > 0) break;
  }
  return { creature: best.creature, flesh: flesh(grow(best.creature)), way: best.way, tried };
}

export class Nursery extends Hands<Wish, Born> {
  constructor(make: () => Worker) {
    super(make, serve);
  }
}
