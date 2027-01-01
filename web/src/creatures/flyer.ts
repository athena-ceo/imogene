// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One that walks for a while, takes off, goes about in the air, and comes down again.
import * as THREE from 'three';
import { Animal } from './animal';
import { Pilot } from './flight';
import { STEP } from './life';

const WALKS = [4, 8] as const; // seconds
const FLIES = [16, 26] as const;
const FIRST = [0, 5] as const; // before it takes off for the first time
const AGAIN = 2.5; // and after it came down without meaning to
const FAR = 3; // metres further from its home than it walks
const HIGH = [3, 6] as const; // metres above its home
const CLEAR = 1.5; // metres that the ground may rise where it flies
const NEAR = 2.5; // metres from where it wants to be, at which it chooses somewhere else
const ROOMY = 0.8; // of the sizes of two together, nearer than which they make way for each other
const SHUNS = 25; // how far off their way, in metres, at most
const POSES = 1.1; // seconds in the air before its picture is taken

export class Flyer extends Animal {
  readonly pilot = new Pilot(this.life, (x, z) => this.place.ground(x, z));
  private left = this.between(FIRST);
  private flew = false;
  private goal = new THREE.Vector3();

  /** Up it goes, or down, without waiting any longer. */
  hurry(): void {
    this.left = 0;
  }

  /** For a picture: in the air, its wings open. */
  override settle(): void {
    this.hurry();
    for (let t = 0; t < POSES; t += this.pilot.grounded ? 0 : 0.05) this.moment(0.05);
  }

  private between([low, high]: readonly [number, number]): number {
    return low + (high - low) * this.random();
  }

  protected override live(): void {
    const { goal, at, pilot } = this;
    const to = goal.clone();
    if (!pilot.grounded)
      for (const other of this.everyone) {
        const away = at.clone().sub(other.at);
        const near = 1 - away.length() / ((this.size + other.size) * ROOMY);
        if (other !== this && near > 0) to.addScaledVector(away.normalize(), near * SHUNS);
      }
    pilot.step([to.x, to.y, to.z]);
  }

  private onward(): void {
    const { home, place } = this;
    for (let tries = 0; tries < 20; tries++) {
      const a = this.random() * 6.28;
      const r = (this.range.far + FAR) * Math.sqrt(this.random());
      this.goal.set(Math.cos(a) * r, this.between(HIGH), Math.sin(a) * r).add(home);
      // not where a hill is, nor behind one
      if ([0.5, 1, 1.6].every((s) => place.ground(home.x + Math.cos(a) * r * s, home.z + Math.sin(a) * r * s) < home.y + CLEAR)) break;
    }
  }

  protected override wander(): void {
    const { pilot, last } = this;
    this.left -= STEP;
    if (pilot.doing === 'walks') {
      super.wander();
      // one that came down without meaning to tries again soon
      if (this.flew) this.left = Math.min(this.left, AGAIN);
      this.flew = false;
      if (this.left > 0 || this.life.aloft > 0) return;
      pilot.takeOff();
      this.onward();
      this.left = this.between(FLIES);
      return;
    }
    this.flew = pilot.doing === 'flies';
    const now = new THREE.Vector3().fromArray(this.life.centre());
    this.going.copy(now).sub(last).divideScalar(STEP);
    last.copy(now);
    if (pilot.doing === 'lands') {
      this.left = this.between(WALKS);
      return;
    }
    if (this.left < 0 && pilot.doing === 'flies') {
      // home first, and low, and then down
      this.goal.set(this.home.x, this.home.y + 2, this.home.z);
      if (now.distanceTo(this.goal) < (this.range.far + FAR) * 0.7) pilot.land();
      return;
    }
    if (Math.hypot(now.x - this.goal.x, now.z - this.goal.z) < NEAR) this.onward();
  }
}

/** A creature that lives, in the way its genes say. */
export const alive = (...given: ConstructorParameters<typeof Animal>): Animal => new (given[0].air ? Flyer : Animal)(...given);
