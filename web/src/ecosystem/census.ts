// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What can be said of the island at one moment. It only looks.
import type { Ecosystem } from './ecosystem';
import { G } from './genes';

/** By what they live on. The line is ours, drawn to count them: the animals know nothing of it. */
export const LIVINGS = ['grazers', 'both', 'hunters'] as const;
export type Living = (typeof LIVINGS)[number];
const livingOn = (diet: number): Living => (diet < 0.35 ? 'grazers' : diet < 0.65 ? 'both' : 'hunters');
export const living = (a: { genes: ArrayLike<number> }): Living => livingOn(a.genes[G.diet]!);

/** What most of a line is: of which kind, the one that this descends from (0 when they are as they came ashore), and how many
 * are. `shown` is how far off one of the line is made out where it stands, against one in plain sight. */
export type Lead = { kind: number; of: number; many: number; shown: number; generation: number; living: Living };
/** `lines` is how many descend from each landing's creature. */
export type Census = { generation: number; count: Record<Living, number>; lines: Record<number, number>; skins: Record<number, Lead>; reefs: { living: number; ruins: number } };

export function census(e: Ecosystem): Census {
  const { animals } = e;
  const count = { grazers: 0, both: 0, hunters: 0 };
  const all = new Map<number, { many: number; kinds: Map<number, number>; shown: number; generation: number; diet: number }>();
  for (const a of animals) {
    count[living(a)]++;
    let line = all.get(a.line);
    if (!line) all.set(a.line, (line = { many: 0, kinds: new Map(), shown: 0, generation: 0, diet: 0 }));
    line.many++;
    line.kinds.set(a.kind, (line.kinds.get(a.kind) ?? 0) + 1);
    line.shown += e.plain(a, e.ground.at(a.x, a.y), 0);
    line.generation += a.generation;
    line.diet += a.genes[G.diet]!;
  }
  const standing = e.reefs.all.length;
  const alive = e.reefs.living().length;
  const reefs = { living: alive, ruins: standing - alive };
  const lines: Census['lines'] = {};
  const skins: Census['skins'] = {};
  let generation = 0;
  for (const [line, { many: n, kinds, shown, generation: g, diet }] of all) {
    const [kind, many] = [...kinds].reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] < a[0]) ? b : a));
    lines[line] = n;
    skins[line] = { kind, of: e.kinds.get(kind)!.of, many, shown: shown / n, generation: g / n, living: livingOn(diet / n) };
    generation += g;
  }
  return { generation: animals.length ? generation / animals.length : 0, count, lines, skins, reefs };
}

/** Why a family looks as it does: it is seen from afar, those that stand out are caught first, or it is hard to see. */
export const REASONS = ['seen', 'sorted', 'hidden'] as const;
export type Reason = (typeof REASONS)[number];
const [FAR, NEAR, SHIFT] = [0.75, 0.5, 0.85];
/** From how a family was when it came and how it is now. Nothing where neither can be said, nor while nobody hunts. */
export function reason(was: Lead, now: Lead, { count }: Census): Reason | null {
  if (now.living !== 'hunters' && !count.hunters) return null;
  const less = now.shown < SHIFT * was.shown;
  if (less) return now.shown < NEAR ? 'hidden' : 'sorted';
  return now.shown > FAR ? 'seen' : null;
}
