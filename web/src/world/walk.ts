// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Going about the island on foot.
import * as THREE from 'three';
import type { Hands } from './hands';
import type { Land, Obstacle, Spot } from './land';
import type { Stick } from './stick';

const PACE = 4.6; // metres a second
const RUN = 2.1;
const LOOK = 0.0032;

export class Walker {
  at: Spot;
  turn: number; // 0 looks north
  tilt = 0.06;
  walked = 0; // metres
  private speed = { forward: 0, side: 0, turn: 0 };
  private eye = 0;

  constructor(private hands: Hands, private stick: Stick, private land: Land, private obstacles: readonly Obstacle[]) {
    const { sites, facing } = land.plan;
    this.at = { x: sites.landing.x, z: sites.landing.z };
    this.turn = facing + 0.1;
    this.eye = land.eye(this.at);
  }

  look(dx: number, dy: number, finger: boolean): void {
    const much = LOOK * (finger ? 1.5 : 1);
    this.turn += dx * much;
    this.tilt = Math.min(1.25, Math.max(-1.1, this.tilt + dy * much));
  }

  step(dt: number, camera: THREE.PerspectiveCamera): void {
    let [forward, side, turn] = this.hands.way;
    side += this.stick.side;
    forward += this.stick.forward;
    const size = Math.max(1, Math.hypot(forward, side)) / (this.hands.running ? RUN : 1);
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
