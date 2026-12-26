// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Looking at the island from the air: it turns by itself until someone takes hold of it.
import { Vector3 } from 'three';
import type { Hands } from './hands';
import type { Land } from './land';

const [CLOSE, HIGH] = [12, 190]; // metres from what is looked at
const [LOW, STEEP] = [0.08, 1.4]; // above the horizon, in radians
const WIDE = 48; // how far from the middle one can look
const DRIFT = 0.03;
const CLEAR = 2.5; // metres above the ground
const GRAB = 0.005;
const [GLIDE, FOLLOW] = [2.2, 14]; // how fast the eye goes to its place: by itself, and in the hand
const clamp = (v: number, from: number, to: number): number => Math.min(to, Math.max(from, v));

type View = { at: Vector3; turn: number; lift: number; far: number };

export class Flight {
  /** Whether someone has taken hold of it. */
  held = false;
  private drift = DRIFT;
  private view: View;
  private before: View | null = null; // the view to come back to, once something was shown
  private pace = GLIDE;
  private whole = 96; // metres from which all of the island is seen

  constructor(private land: Land, still: boolean) {
    if (still) this.drift = 0;
    this.view = { at: new Vector3(0, 7, 0), turn: land.plan.facing + 0.62, lift: 0.34, far: this.whole };
  }

  /** From how far all of the island is seen, on this screen. */
  fit(whole: number): void {
    for (const v of [this.view, this.before]) if (v?.far === this.whole) v.far = whole;
    this.whole = whole;
  }

  get at(): Vector3 {
    return this.view.at;
  }

  /** Where the eye belongs. */
  get eye(): Vector3 {
    const { at, turn, lift, far } = this.view;
    const eye = new Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)).multiplyScalar(far).add(at);
    eye.y = Math.max(eye.y, this.land.height(eye.x, eye.z) + CLEAR, CLEAR);
    return eye;
  }

  /** The share of the way that the eye goes in this time. */
  ease(dt: number, slower = 1): number {
    return 1 - Math.exp(-dt * this.pace * slower);
  }

  /** Go and look at something, or come back to where one was. */
  show(sight: readonly [eye: Vector3, at: Vector3] | null): void {
    this.pace = GLIDE;
    if (!sight) {
      if (this.before) this.view = this.before;
      this.before = null;
      return;
    }
    this.before ??= this.view;
    const [eye, at] = sight;
    const from = eye.clone().sub(at);
    const far = from.length();
    this.view = { at: at.clone(), turn: Math.atan2(from.x, from.z), lift: Math.asin(from.y / far), far };
  }

  /** The island follows the hand: its near side goes where the hand goes. */
  drag(dx: number, dy: number): void {
    this.hold();
    this.view.turn -= dx * GRAB;
    this.view.lift = clamp(this.view.lift + dy * GRAB, LOW, STEEP);
  }

  /** So many times as far, towards a place on the ground if there is one. Going back up comes back to the middle. */
  zoom(times: number, towards: Vector3 | null = null): void {
    this.hold();
    const { view, land } = this;
    const far = clamp(view.far * times, CLOSE, HIGH);
    const { at } = view;
    if (far < view.far && towards) at.lerp(towards, 1 - far / view.far);
    else if (far > view.far) at.multiplyScalar(clamp((this.whole - far) / Math.max(1, this.whole - view.far), 0, 1));
    const out = Math.hypot(at.x, at.z) / WIDE;
    if (out > 1) at.set(at.x / out, 0, at.z / out);
    const near = clamp((this.whole - far) / (this.whole - CLOSE), 0, 1);
    at.y = 7 + (Math.max(0, land.height(at.x, at.z)) + 1 - 7) * near;
    view.far = far;
  }

  step(dt: number, hands: Hands): void {
    const [forward, side, turn] = hands.way;
    if (side || turn) this.drag((turn - side) * dt * 200, 0);
    if (forward) this.zoom(Math.exp(-forward * dt * 0.9));
    if (!this.held && !this.before) this.view.turn += this.drift * dt;
  }

  /** From here on it is in someone's hand, and stays where they leave it. */
  private hold(): void {
    this.held = true;
    this.pace = FOLLOW;
  }
}
