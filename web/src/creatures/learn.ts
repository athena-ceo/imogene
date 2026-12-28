// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A body that was only described learns to walk: it tries the ways the first creatures walk, then its movement evolves from
// the best of them, and its stance with it. Its shape stays as it was described. The same seed teaches it the same.
import type { Chance } from './exact';
import { legs, lent } from './gait';
import { type Creature, make, mutate, nudge } from './genes';
import { type Known, judge } from './trial';

const LENT = 16; // of the first creatures' ways, those that suit its legs best
const KEPT = 4;
const WELL = 0.8; // about as well as the first creatures
const TRIES = 160;
const FAIR = 0.4; // enough to be seen with
const PATIENCE = 40; // ways tried in vain before one who walks fairly goes with what it knows

/** The same, standing a little otherwise. */
function posed(k: Creature, c: Chance): Creature {
  for (const l of legs(k)) {
    if (c() < 0.4) l.lean += nudge(c) * 0.2;
    if (c() < 0.4) l.part.bend += nudge(c) * 0.25;
    if (c() > 0.3) continue;
    const by = nudge(c) * 0.07;
    l.from += by;
    l.to += by;
  }
  if (c() < 0.3) k.balance += c() * 0.3;
  return make.settle(k);
}

/** What it is once it has learnt, and how many ways it tried: itself, when none of them carried it. */
export function learn(creature: Creature, c: Chance): [Creature, number] {
  let best: Known[] = [];
  let [tried, last] = [0, 0]; // and when it last did better than ever
  const meet = (k: Creature): void => {
    tried++;
    const known = judge(k, best[KEPT - 1]?.able ?? 0.05);
    if (known.able > (best[0]?.able ?? 0)) last = tried;
    if (known.able > 0) best = [...best, known].sort((a, b) => b.able - a.able).slice(0, KEPT);
  };
  for (const k of [creature, ...lent(creature).slice(0, LENT)]) meet(k);
  const able = (): number => best[0]?.able ?? 0;
  while (able() < WELL && tried < TRIES && (able() < FAIR || tried - last < PATIENCE)) {
    const from = best[Math.floor(c() ** 1.5 * best.length)]?.creature ?? creature;
    meet(posed(mutate(from, c, 1, 0.2 + 0.5 * c(), 'kept'), c));
  }
  return [{ ...(best[0]?.creature ?? creature), skin: creature.skin }, tried];
}
