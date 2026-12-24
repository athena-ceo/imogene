// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An image at a moment of its motion. What a rhythm, its pace and its reach mean is written in genes.json.
import { GENES, isSetting } from './catalogue';
import { type Tree, isCall } from './plan';

export type Rhythm = 'wander' | 'breathe' | 'beat';
/** How an image moves, as the genetic engine says it. Pace and reach go from 0 to 1. */
export type Motion = { rhythm: Rhythm; pace: number; reach: number };

/** What tells a setting from the others, from 0 to 1: always the same for the same one. */
const own = (value: number, place: number, gene: string): number => Math.abs(Math.sin(value * 127.1 + place * 3.7 + gene.length * 1.3) * 43758.5) % 1;

const BEAT = 0.75; // beats are a little slower than breaths
const CLENCH = 0.16; // the share of a beat it takes to clench
const RHYTHMS: Record<Rhythm, (angle: number, chance: number) => number> = {
  wander: (a, chance) => Math.sin(a * (0.45 + 0.8 * chance)),
  breathe: Math.sin,
  beat: (a) => {
    const at = ((a * BEAT) / (2 * Math.PI)) % 1;
    const held = at < CLENCH ? at / CLENCH : (1 - at) / (1 - CLENCH);
    return held * held * (3 - 2 * held);
  },
};

/** An image after so many seconds. It sets off from the way it is written, and none of its shapes or colours is replaced:
 * only its settings move, so that the graphics card needs nothing new from one moment to the next. */
export function moved(tree: Tree, motion: Motion, seconds: number): Tree {
  const angle = seconds * (0.35 + 1.15 * motion.pace);
  const far = 0.04 + 0.1 * motion.reach;
  const visit = (t: Tree): Tree => {
    if (!isCall(t)) return t;
    const [gene, ...args] = t;
    return [
      gene,
      ...args.map((a, i) => {
        const takes = GENES[gene]?.takes[i];
        if (typeof a !== 'number' || takes === undefined) return visit(a);
        if (isSetting(takes) && (takes.seed || takes.whole)) return a;
        const [least, most] = isSetting(takes) ? [takes.min, takes.max] : [-Infinity, Infinity];
        const range = isSetting(takes) ? most - least : 1;
        const chance = own(a, i, gene);
        const now = a + (chance < 0.5 ? -1 : 1) * far * range * RHYTHMS[motion.rhythm](angle, chance);
        // two settings that happen to be equal are kept apart, or they would be one to the graphics card, then two
        return Math.min(most, Math.max(least, now)) + 1e-6 * chance;
      }),
    ];
  };
  return visit(tree);
}
