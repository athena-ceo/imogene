// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How the first creatures walk, lent to a new body as a place to begin. Theirs was found by evolution, so none of it is drawn by hand.
import founders from './founders.json';
import type { Creature, Limb, Part } from './genes';

const MUSCLE = ['sway', 'lift', 'squeeze', 'reach', 'waves', 'turn', 'apart'] as const;
const FIRST = (founders as unknown as { creature: Creature }[]).map((f) => f.creature).filter((k) => !k.afloat);
const LOW = 0.6; // no leg grows higher than this on its side
/** The limbs it may stand on, those in front first. */
export const legs = (k: Creature): Limb[] => k.trunk.limbs.filter((l) => l.around === 2 && l.out < LOW && !l.part.eye && !l.part.hard && l.part.length > 0.4).sort((a, b) => a.from - b.from);
const move = (to: Part, from: Part): void => void Object.assign(to, Object.fromEntries(MUSCLE.map((m) => [m, from[m]])));
/** The neck, the head and the tail: whatever carries on from the trunk. */
const single = (k: Creature, front: boolean): Part | undefined => k.trunk.limbs.find((l) => l.around === 1 && !l.part.hard && (front ? l.from < 0.3 : l.from > 0.7))?.part;

const HALF = Math.PI;
/** Its feet are on the ground when they were in the air: whoever went backwards goes forwards. */
function turned(k: Creature): Creature {
  const child = structuredClone(k);
  for (const l of legs(child)) l.part.apart = (l.part.apart + HALF) % (2 * HALF);
  return child;
}

/** The same body, moving as each of the first creatures does, those with as many pairs of legs first, and each the
 * other way round too. */
export function lent(body: Creature): Creature[] {
  const mine = legs(body);
  if (!mine.length) return [];
  const pairs = (l: Limb[]): number => l.reduce((n, x) => n + x.rows, 0);
  return FIRST.filter((k) => legs(k).length)
    .sort((a, b) => Math.abs(pairs(legs(a)) - pairs(mine)) - Math.abs(pairs(legs(b)) - pairs(mine)))
    .flatMap((k) => {
      const child = structuredClone(body);
      const theirs = legs(k);
      legs(child).forEach((l, i, all) => {
        const from = theirs[all.length < 2 ? theirs.length - 1 : Math.round((i / (all.length - 1)) * (theirs.length - 1))]!;
        move(l.part, from.part);
        Object.assign(l, { follow: from.follow, against: from.against });
      });
      move(child.trunk, k.trunk);
      for (const front of [true, false]) {
        const [to, from] = [single(child, front), single(k, front)];
        if (to && from) move(to, from);
      }
      Object.assign(child, { pace: k.pace, snap: k.snap });
      return [child, turned(child)];
    });
}
