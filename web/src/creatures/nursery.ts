// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where creatures are bred and given their flesh, away from the page, which goes on moving meanwhile.
import { type Chance, chance } from './exact';
import { type Flesh, flesh } from './flesh';
import { Hands } from './hands';
import { type Creature, mate, mutate, unlike } from './genes';
import { grow } from './growth';
import { type Guest, hosting } from './guests';
import { learn } from './learn';
import type { Level } from './life';
import { ability } from './trial';

/** `guest` is what the child takes in from the warm pond. */
type Childlike = { parents: Creature[]; much: number; skins: number; guest?: Guest };
/** `learnt` is what came of the same lesson before, if it was remembered. */
type Lesson = { kind: 'lesson'; creature: Creature; seed: number; learnt?: Creature };
export type Wish = { kind: 'flesh'; creature: Creature } | Lesson | ({ kind: 'child'; seed: number } & Childlike);
/** `able` is 0 for one that cannot move. */
export type Born = { creature: Creature; flesh: Flesh; way: Level; able: number; tried: number };
const TRIES = 40;
const SECONDS = 6;
const ENOUGH = 0.45; // of what its parent can do

/** A child as chance has it, or none when it looks too much like one of its parents. */
export function conceive({ parents, much, skins, guest }: Childlike, c: Chance): Creature | null {
  const [a, b] = parents as [Creature, Creature?];
  const child = b ? mutate(mate(...((c() < 0.5 ? [a, b] : [b, a]) as [Creature, Creature]), c), c, skins, much * 0.5) : mutate(a, c, skins, much);
  const own = guest ? hosting(child, guest) : child;
  if (!own) return null;
  // another skin does not make it another creature: counted here, it would be inherited less often than not
  return parents.some((p) => unlike(p, { ...own, skin: p.skin }) < 0.3 + much * 0.6) ? null : own;
}

function embody(creature: Creature, tried: number, { able, way } = ability(creature, SECONDS)): Born {
  return { creature, flesh: flesh(grow(creature)), way, able, tried };
}

/** The first of some children that can move, though less well perhaps than its parents. */
export function raise(parents: readonly Creature[], children: Iterable<Creature | null>): Omit<Born, 'flesh'> {
  const known = parents.map((p) => ability(p, SECONDS));
  const floor = Math.min(...known.map((k) => k.able)) * ENOUGH;
  let best = { creature: parents[0]!, able: 0, way: known[0]!.way }; // a twin, if no child of theirs can move
  let tried = 0;
  for (const child of children) {
    tried++;
    if (!child) continue;
    const { able, way } = ability(child, SECONDS);
    if (able > best.able) best = { creature: child, able, way };
    if (able >= floor && able > 0) break;
  }
  return { ...best, tried };
}

/** One child as chance has it, that can move and does not look the same as its parents. */
export function serve(wish: Wish): Born {
  if (wish.kind === 'flesh') return embody(wish.creature, 0);
  if (wish.kind === 'lesson') {
    const known = wish.learnt && ability(wish.learnt);
    if (known?.able) return embody(wish.learnt!, 0, known);
    const [creature, tried] = learn(wish.creature, chance(wish.seed));
    return embody(creature, tried, ability(creature)); // for as long as it was judged while it learned
  }
  const c = chance(wish.seed);
  const born = raise(wish.parents, (function* () {
    for (let k = 0; k < TRIES; k++) yield conceive(wish, c);
  })());
  return { ...born, flesh: flesh(grow(born.creature)) };
}

export class Nursery extends Hands<Wish, Born> {
  constructor(make: () => Worker) {
    super(make, serve);
  }
}
