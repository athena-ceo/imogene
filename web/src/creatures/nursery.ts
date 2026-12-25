// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Where creatures are bred and given their flesh, away from the page, which goes on moving meanwhile.
import { chance } from './exact';
import { type Flesh, flesh } from './flesh';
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

type Hand = { worker: Worker; busy: ((born: Born) => void) | null };

/** Several hands at once, or none where a page may not have them: then it does the work itself, between two moments. */
export class Nursery {
  private hands: Hand[] = [];
  private waiting: { wish: Wish; done: (born: Born) => void }[] = [];
  private alone = false;

  constructor(make: () => Worker, many = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2))) {
    const surrender = (): void => {
      if (this.alone) return;
      this.alone = true;
      for (const h of this.hands) h.worker.terminate();
      this.hands = [];
      void this.byItself();
    };
    try {
      for (let i = 0; i < many; i++) {
        const hand: Hand = { worker: make(), busy: null };
        hand.worker.onmessage = ({ data }: MessageEvent<Born>) => {
          const done = hand.busy;
          hand.busy = null;
          this.next();
          done?.(data);
        };
        hand.worker.onerror = surrender;
        this.hands.push(hand);
      }
    } catch {
      surrender();
    }
  }

  ask(wish: Wish): Promise<Born> {
    return new Promise((done) => {
      this.waiting.push({ wish, done });
      if (this.alone) void this.byItself();
      else this.next();
    });
  }

  private given: { wish: Wish; done: (born: Born) => void }[] = [];
  private next(): void {
    for (const h of this.hands) {
      if (h.busy) continue;
      const job = this.waiting.shift();
      if (!job) return;
      this.given.push(job);
      h.busy = (born) => {
        this.given.splice(this.given.indexOf(job), 1);
        job.done(born);
      };
      h.worker.postMessage(job.wish);
    }
  }

  private working = false;
  private async byItself(): Promise<void> {
    this.waiting.unshift(...this.given.splice(0));
    if (this.working) return;
    this.working = true;
    for (let job = this.waiting.shift(); job; job = this.waiting.shift()) {
      await new Promise((r) => setTimeout(r, 30));
      job.done(serve(job.wish));
    }
    this.working = false;
  }
}
