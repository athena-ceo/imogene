// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Which way a creature wishes to go: towards what draws it, clear of what stands in its way, and with its herd if it has
// one. The herd follows the three rules of Craig Reynolds, "Flocks, Herds, and Schools" (1987): keep clear of your
// neighbours, go the way they go, stay near them. Nobody leads, and nothing here moves anyone: it only says a direction.
import * as THREE from 'three';
import type { Obstacle } from '../world/land';

export type Mover = { at: THREE.Vector3; going: THREE.Vector3; size: number };
const ROOM = 1.3; // metres from which something in the way is felt
const APART = 0.75; // of its size, kept between two of a herd
const SEES = 10; // times its size
const URGE = 0.6; // where a herd is going matters less to each than the herd

/** Away from a round thing, the more so the nearer it is. */
function clear(wish: THREE.Vector3, at: THREE.Vector3, from: { x: number; z: number }, edge: number): void {
  const [x, z] = [at.x - from.x, at.z - from.z];
  const d = Math.hypot(x, z) + 1e-6;
  const near = 1 - (d - edge) / ROOM;
  if (near <= 0) return;
  wish.x += (x / d) * near * 2.2;
  wish.z += (z / d) * near * 2.2;
}

export function steer(me: Mover, aim: THREE.Vector3, herd: readonly Mover[], others: readonly Mover[], obstacles: readonly Obstacle[]): THREE.Vector3 {
  const rest = herd.filter((o) => o !== me).sort((a, b) => a.at.distanceTo(me.at) - b.at.distanceTo(me.at));
  const seen = rest.filter((o) => o.at.distanceTo(me.at) < SEES * me.size);
  const lost = rest.length > 0 && !seen.length; // then it makes for the nearest
  const wish = (lost ? rest[0]!.at : aim).clone().sub(me.at).normalize();
  if (seen.length) {
    wish.multiplyScalar(URGE);
    const [middle, way, off] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const o of seen) {
      middle.add(o.at);
      way.add(o.going);
      const gap = me.at.clone().sub(o.at);
      const near = 1 - gap.length() / (APART * (me.size + o.size) * 0.5 + 0.4);
      if (near > 0) off.addScaledVector(gap.normalize(), near);
    }
    const far = middle.divideScalar(seen.length).sub(me.at);
    wish.addScaledVector(off, 2.4);
    wish.addScaledVector(way.normalize(), 0.8);
    wish.addScaledVector(far.clone().normalize(), Math.min(1, far.length() / (2 * me.size)) * 0.9);
  }
  for (const o of others) if (o !== me && Math.abs(o.at.y - me.at.y) < (o.size + me.size) / 2) clear(wish, me.at, o.at, (o.size + me.size) * 0.32);
  for (const o of obstacles) if (o.top === undefined || me.at.y - me.size * 0.3 < o.top) clear(wish, me.at, o, o.r + me.size * 0.35);
  return wish;
}

/** Whoever is behind the herd hurries, and whoever is ahead of it waits: how fast its rhythm goes, against its usual one. */
export function tempo(me: Mover, herd: readonly Mover[]): number {
  const rest = herd.filter((o) => o !== me);
  if (!rest.length || me.going.lengthSq() < 1e-6) return 1;
  const middle = rest.reduce((sum, o) => sum.add(o.at), new THREE.Vector3()).divideScalar(rest.length);
  const behind = middle.sub(me.at).dot(me.going.clone().normalize());
  return 1 + THREE.MathUtils.clamp(behind / (4 * me.size), -0.3, 0.3);
}
