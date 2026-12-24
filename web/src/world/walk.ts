// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Going about the island: keys and dragging on a computer, two thumbs on a phone.
import * as THREE from 'three';
import { type Obstacle, SITES, type Land, type Spot } from './land';

const PACE = 4.6; // metres a second
const RUN = 2.1;
const KEYS: Record<string, [forward: number, side: number, turn: number]> = {
  KeyW: [1, 0, 0], ArrowUp: [1, 0, 0], KeyS: [-1, 0, 0], ArrowDown: [-1, 0, 0],
  KeyA: [0, -1, 0], KeyD: [0, 1, 0], ArrowLeft: [0, 0, 1], ArrowRight: [0, 0, -1],
};
const LOOK = 0.0032;

type Touch = { id: number; from: [number, number]; at: [number, number]; moved: number; walks: boolean };

export class Walker {
  at: Spot = { x: SITES.landing.x, z: SITES.landing.z };
  turn = 0.1; // 0 looks north, away from the beach
  tilt = 0.06;
  walked = 0; // metres
  private down = new Set<string>();
  private touches = new Map<number, Touch>();
  private speed = { forward: 0, side: 0, turn: 0 };
  private eye = 0;
  private gone = new AbortController();
  /** Whether keys and fingers walk: not while the island is only looked at from above. */
  awake = false;

  constructor(view: HTMLElement, private land: Land, private obstacles: readonly Obstacle[], private onPick: (x: number, y: number) => void, onStir: () => void) {
    this.eye = land.eye(this.at);
    const { signal } = this.gone;
    addEventListener('keydown', (e) => {
      if (!this.awake || !KEYS[e.code] || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      this.down.add(e.code);
      if (e.shiftKey) this.down.add('run');
      onStir();
    }, { signal });
    addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      if (e.key === 'Shift') this.down.delete('run');
    }, { signal });
    addEventListener('blur', () => this.down.clear(), { signal });
    view.addEventListener('pointerdown', (e) => {
      view.setPointerCapture(e.pointerId);
      const at: [number, number] = [e.clientX, e.clientY];
      const walks = this.awake && e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && ![...this.touches.values()].some((t) => t.walks);
      this.touches.set(e.pointerId, { id: e.pointerId, from: at, at, moved: 0, walks });
    });
    view.addEventListener('pointermove', (e) => {
      const t = this.touches.get(e.pointerId);
      if (!t) return;
      const [dx, dy] = [e.clientX - t.at[0], e.clientY - t.at[1]];
      t.moved += Math.hypot(dx, dy);
      t.at = [e.clientX, e.clientY];
      if (t.moved > 6) onStir();
      if (t.walks || !this.awake) return;
      const much = LOOK * (e.pointerType === 'touch' ? 1.5 : 1);
      this.turn += dx * much;
      this.tilt = Math.min(1.25, Math.max(-1.1, this.tilt + dy * much));
    });
    const up = (e: PointerEvent): void => {
      const t = this.touches.get(e.pointerId);
      this.touches.delete(e.pointerId);
      if (t && t.moved < 7 && e.type === 'pointerup') this.onPick(e.clientX, e.clientY);
    };
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
  }

  /** Hear nothing any more. */
  leave(): void {
    this.gone.abort();
  }

  /** Where the thumb that walks is, for showing it. */
  get thumb(): Touch | undefined {
    return [...this.touches.values()].find((t) => t.walks && t.moved > 6);
  }

  step(dt: number, camera: THREE.PerspectiveCamera): void {
    let [forward, side, turn] = [0, 0, 0];
    for (const k of this.down) {
      const go = KEYS[k];
      if (go) [forward, side, turn] = [forward + go[0], side + go[1], turn + go[2]];
    }
    const thumb = this.thumb;
    if (thumb) {
      side += THREE.MathUtils.clamp((thumb.at[0] - thumb.from[0]) / 55, -1, 1);
      forward -= THREE.MathUtils.clamp((thumb.at[1] - thumb.from[1]) / 55, -1, 1);
    }
    const size = Math.max(1, Math.hypot(forward, side)) / (this.down.has('run') ? RUN : 1);
    const ease = 1 - Math.exp(-dt * 9);
    this.speed.forward += (forward / size - this.speed.forward) * ease;
    this.speed.side += (side / size - this.speed.side) * ease;
    this.speed.turn += (turn - this.speed.turn) * ease;
    this.turn += this.speed.turn * dt * 1.5;
    const [s, c] = [Math.sin(this.turn), Math.cos(this.turn)];
    const before = this.at;
    // small steps, so that nothing is passed through at a slow frame
    const parts = Math.ceil((dt * PACE * RUN) / 0.12);
    for (let i = 0; i < parts; i++) {
      const far = (PACE * dt) / parts;
      this.at = this.land.walk(this.at, (-s * this.speed.forward + c * this.speed.side) * far, (-c * this.speed.forward - s * this.speed.side) * far, this.obstacles);
    }
    this.walked += Math.hypot(this.at.x - before.x, this.at.z - before.z);
    this.eye += (this.land.eye(this.at) - this.eye) * (1 - Math.exp(-dt * 11));
    camera.position.set(this.at.x, this.eye + 0.035 * Math.sin(this.walked * 2.6), this.at.z);
    camera.rotation.set(this.tilt, this.turn, 0, 'YXZ');
  }
}
