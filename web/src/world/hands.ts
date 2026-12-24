// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What keys, a mouse and fingers ask of the island, whether one walks on it or looks at it from above.

const KEYS: Record<string, readonly [forward: number, side: number, turn: number]> = {
  KeyW: [1, 0, 0], ArrowUp: [1, 0, 0], KeyS: [-1, 0, 0], ArrowDown: [-1, 0, 0],
  KeyA: [0, -1, 0], KeyD: [0, 1, 0], ArrowLeft: [0, 0, 1], ArrowRight: [0, 0, -1],
};
const STILL = 7; // dots moved by a finger that only touches
const WHEEL = 0.0015; // how much closer for each dot scrolled
const FINGERS = 8; // a trackpad says so much less when it is pinched

type Point = readonly [x: number, y: number];
type Touch = { at: Point; moved: number };
const between = ([a, b]: Point, [c, d]: Point): number => Math.hypot(a - c, b - d);

export type Asked = {
  onPick: (x: number, y: number) => void;
  onDrag: (dx: number, dy: number, finger: boolean) => void;
  /** So many times as far as before, from what is at this place of the screen. */
  onZoom: (times: number, x: number, y: number) => void;
  /** Anything more than a touch. */
  onStir: () => void;
};

export class Hands {
  private down = new Set<string>();
  private touches = new Map<number, Touch>();
  private gone = new AbortController();

  constructor(view: HTMLElement, asked: Asked) {
    const { signal } = this.gone;
    addEventListener('keydown', (e) => {
      if (!KEYS[e.code] || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as Element).closest?.('[role=dialog]')) return; // it scrolls what is read there
      e.preventDefault();
      this.down.add(e.code);
      if (e.shiftKey) this.down.add('run');
      asked.onStir();
    }, { signal });
    addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      if (e.key === 'Shift') this.down.delete('run');
    }, { signal });
    addEventListener('blur', () => this.down.clear(), { signal });
    view.addEventListener('pointerdown', (e) => {
      view.setPointerCapture(e.pointerId);
      const at: Point = [e.clientX, e.clientY];
      this.touches.set(e.pointerId, { at, moved: 0 });
      if (this.pinched) for (const t of this.touches.values()) t.moved = STILL; // two fingers never pick
    });
    view.addEventListener('pointermove', (e) => {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      const [pair, before] = [this.pinched, t.at];
      const apart = pair && between(pair[0].at, pair[1].at);
      t.at = [e.clientX, e.clientY];
      t.moved += between(before, t.at);
      if (t.moved >= STILL) asked.onStir();
      if (pair) {
        const [a, b] = [pair[0].at, pair[1].at];
        asked.onZoom(Math.max(1, apart!) / Math.max(1, between(a, b)), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      } else asked.onDrag(t.at[0] - before[0], t.at[1] - before[1], e.pointerType === 'touch');
    });
    const up = (e: PointerEvent): void => {
      const t = this.touches.get(e.pointerId);
      this.touches.delete(e.pointerId);
      if (t && t.moved < STILL && e.type === 'pointerup') asked.onPick(e.clientX, e.clientY);
    };
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', (e) => {
      e.preventDefault(); // or a trackpad would enlarge the page
      const dots = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 32 : 1) * (e.ctrlKey ? FINGERS : 1);
      asked.onStir();
      asked.onZoom(Math.exp(WHEEL * Math.max(-240, Math.min(240, dots))), e.clientX, e.clientY);
    }, { passive: false });
  }

  /** Hear nothing any more. */
  leave(): void {
    this.gone.abort();
  }

  /** The two fingers that bring closer, if there are two. */
  private get pinched(): [Touch, Touch] | null {
    const [a, b, more] = this.touches.values();
    return a && b && !more ? [a, b] : null;
  }

  get running(): boolean {
    return this.down.has('run');
  }

  /** Which way the keys ask to go. */
  get way(): [forward: number, side: number, turn: number] {
    const way: [number, number, number] = [0, 0, 0];
    for (const k of this.down) KEYS[k]?.forEach((v, i) => (way[i]! += v));
    return way;
  }
}
