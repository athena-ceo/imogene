// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How a body walks, learnt once from its own muscles and kept as one beat of its rhythm, so that hundreds can walk at
// once: living every spring of every animal is only possible for a few.
import { Pose } from '../../creatures/flesh';
import type { Creature } from '../../creatures/genes';
import { grow, type Body } from '../../creatures/growth';
import { Life, STEP } from '../../creatures/life';

export const FRAMES = 24;
const LEARNS = 5; // seconds before the beat that is kept: it has found its feet by then
const JOINT = 6; // frames in which the end of the beat goes back to its start

/** `poses` holds, for each frame and then for standing still, three rows of four numbers for each ring, as if it always
 * stood at the middle and walked along z. */
export type Gait = { body: Body; poses: Float32Array; stride: number; rings: number };

export function learn(creature: Creature): Gait {
  const body = grow(creature);
  const life = new Life(body);
  const pose = new Pose(body);
  for (let t = 0; t < LEARNS; t += STEP) life.step();
  const rings = body.rings.length;
  const beat = 1 / body.pace;
  const many = Math.round(beat / STEP);
  const from = Array.from(life.centre());
  const seen: { at: number[]; now: Float32Array; facing: readonly [number, number] }[] = [];
  for (let k = 0; k <= many; k++) {
    const now = new Float32Array(rings * 16);
    pose.write(life.at, now);
    seen.push({ at: Array.from(life.centre()), now, facing: life.facing() });
    life.step();
  }
  const last = seen.at(-1)!.at;
  const [dx, dz] = [last[0]! - from[0]!, last[2]! - from[2]!];
  const stride = Math.hypot(dx, dz);
  const [s, c] = [dx / stride, dz / stride]; // turned so that it goes along z
  const width = rings * 12;
  const poses = new Float32Array((FRAMES + 1) * width);
  /** One moment of the beat, for all rings, brought to the middle. */
  const at = (time: number, out: Float32Array): void => {
    const k = Math.min(many, Math.max(0, Math.round(time * many)));
    const { now } = seen[k]!;
    const [mx, mz] = [from[0]! + dx * time, from[2]! + dz * time];
    for (let r = 0; r < rings; r++)
      for (let col = 0; col < 4; col++) {
        const [x, y, z] = [now[r * 16 + col * 4]! - (col === 3 ? mx : 0), now[r * 16 + col * 4 + 1]!, now[r * 16 + col * 4 + 2]! - (col === 3 ? mz : 0)];
        out[r * 12 + col] = x * c - z * s;
        out[r * 12 + 4 + col] = y;
        out[r * 12 + 8 + col] = x * s + z * c;
      }
  };
  const [one, first, end] = [new Float32Array(width), new Float32Array(width), new Float32Array(width)];
  at(0, first);
  at(1, end);
  for (let f = 0; f < FRAMES; f++) {
    at(f / FRAMES, one);
    // a beat never ends quite as it began
    const back = Math.max(0, (f - (FRAMES - JOINT)) / JOINT);
    for (let i = 0; i < width; i++) {
      const v = one[i]! + (first[i]! - end[i]!) * back;
      poses[f * width + i] = v;
      poses[FRAMES * width + i]! += v / FRAMES;
    }
  }
  return { body, poses, stride, rings };
}
