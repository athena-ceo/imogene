// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How images move from one arrangement to another: each towards its place, and never in a hurry. A new aim may come at
// any moment, also halfway. An image that comes grows from the middle, and one that has no place any more shrinks away.
import type { Spot, Spots } from './arrange';
import { membrane, outline } from './membrane';
import { calm } from './mover';

type Moment = Spot & { seen: number };
const PARTS = ['x', 'y', 'w', 'h', 'k', 'seen'] as const;
const PACE = 115; // milliseconds in which an image goes two thirds of its way
const NEAR = 0.15; // dots: closer than that, it has arrived
const SMALL = 84; // dots across: less, and there is no room for a whole bud on an image
const ABOVE = 201; // as the heart is at 200, on top of every other image

export class Drift {
  private goal: Spots = new Map();
  private now = new Map<string, Moment>();
  private held = new Map<string, HTMLElement>();
  private buds = new Map<string, HTMLElement>();
  private frame = 0;
  private last = 0;
  private heart: string | null = null;

  /** `drawn` is told of every moment, and `arrived` once everything is in its place. */
  constructor(
    private drawn: (at: ReadonlyMap<string, Moment>) => void,
    private arrived: (goal: Spots) => void,
  ) {}

  end(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** The `bud` of an image goes where it goes, above every image. */
  hold(id: string, element: HTMLElement | null, bud = false): void {
    const held = bud ? this.buds : this.held;
    if (element) held.set(id, element);
    else held.delete(id);
  }

  /** Those that are seen now, also the ones that are leaving. */
  seen = (): string[] => [...this.now.keys()];
  moving = (): boolean => !!this.frame;

  /** What holds the images has moved in the page by this much, and they have not. */
  shift(x: number, y: number): void {
    for (const s of this.now.values()) Object.assign(s, { x: s.x + x, y: s.y + y });
  }

  aim(goal: Spots, middle: { x: number; y: number }, heart: string | null): void {
    this.goal = goal;
    this.heart = heart;
    for (const [id, g] of goal) if (!this.now.has(id)) this.now.set(id, { ...this.small(g), ...middle, seen: 0 });
    this.draw();
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }

  private small = (s: Spot): Spot => ({ ...s, w: s.w * 0.15, h: s.h * 0.15 });

  private step = (time: number): void => {
    const part = calm() ? 1 : 1 - Math.exp(-Math.min(50, Math.max(0, time - this.last)) / PACE);
    this.last = time;
    let left = 0;
    for (const [id, s] of this.now) {
      const place = this.goal.get(id);
      const g: Moment = place ? { ...place, seen: 1 } : { ...s, w: 0, h: 0, seen: 0 };
      for (const p of PARTS) {
        s[p] += (g[p] - s[p]) * part;
        left = Math.max(left, Math.abs(g[p] - s[p]) * (p === 'k' || p === 'seen' ? 20 : 1));
      }
      s.z = g.z;
      if (!place && s.seen < 0.02) this.now.delete(id);
    }
    if (left > NEAR) {
      this.draw();
      this.frame = requestAnimationFrame(this.step);
      return;
    }
    this.frame = 0;
    for (const [id, g] of this.goal) this.now.set(id, { ...g, seen: 1 });
    for (const id of this.seen()) if (!this.goal.has(id)) this.now.delete(id);
    this.draw();
    this.arrived(this.goal);
  };

  private draw(): void {
    for (const [id, s] of this.now) {
      const element = this.held.get(id);
      if (!element) continue;
      const bud = this.buds.get(id);
      for (const [e, z] of [[element, s.z], [bud, s.z + ABOVE]] as const) {
        if (!e) continue;
        Object.assign(e.style, { width: `${s.w}px`, height: `${s.h}px`, transform: `translate(${s.x - s.w / 2}px,${s.y - s.h / 2}px)`, opacity: `${s.seen}`, zIndex: `${z}` });
        e.toggleAttribute('data-small', s.w < SMALL);
      }
      (element.firstElementChild as HTMLElement).style.borderRadius = outline(membrane(id), s.k);
      // a button that came under a finger still on its way up would be pressed by it
      const size = this.goal.get(id)?.w ?? 0;
      element.toggleAttribute('data-grown', id === this.heart && s.w > size * 0.8 && s.w > SMALL);
    }
    this.drawn(this.now);
  }
}
