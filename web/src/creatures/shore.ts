// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The beach of someone's island, as somewhere creatures live: the island they walk on, with its ground, its plants and its sun.
import * as THREE from 'three';
import { Island } from '../world/island';
import { type Isle, isle } from '../world/isle';
import type { Land, Spot } from '../world/land';
import { hazy } from '../world/looks';
import type { Skins } from '../world/skins';
import type { Beach } from './home';
import type { Place, Somewhere } from './setting';

const DRY = 0.25; // metres above the sea that creatures keep to
const ROOM = 8; // metres they need around the middle of where they live
const NEAR = 26; // and how far that may be from where people land
const EASY = 0.45; // steeper ground than this is no place for them

/** Where there is most room for creatures near the landing: open, dry, and nearly flat. */
export function haunt(land: Land): Spot {
  const { landing } = land.plan.sites;
  const good = (x: number, z: number): number => Number(land.height(x, z) > DRY && land.slope(x, z) < EASY);
  let [best, most] = [{ x: landing.x, z: landing.z }, -1];
  for (let dx = -NEAR; dx <= NEAR; dx += 2)
    for (let dz = -NEAR; dz <= NEAR; dz += 2) {
      const far = Math.hypot(dx, dz);
      const [x, z] = [landing.x + dx, landing.z + dz];
      if (far > NEAR || !good(x, z)) continue;
      let room = -far / 4; // of two alike, the nearer
      for (let i = -ROOM; i <= ROOM; i += 2) for (let j = -ROOM; j <= ROOM; j += 2) if (Math.hypot(i, j) <= ROOM) room += good(x + i, z + j);
      if (room > most) [best, most] = [{ x, z }, room];
    }
  return best;
}

export class Shore implements Place {
  readonly island: Island;
  readonly far = 900;
  readonly room: number = 1;
  readonly facing: number;
  readonly home: THREE.Vector3;

  constructor(readonly skins: Skins<string>, { nature, land }: Isle) {
    this.island = new Island(skins, nature, land);
    const { x, z } = haunt(land);
    this.home = new THREE.Vector3(x, this.ground(x, z), z);
    this.facing = land.plan.facing;
  }

  get scene(): THREE.Scene {
    return this.island.scene;
  }

  get obstacles(): Island['obstacles'] {
    return this.island.obstacles;
  }

  ground = (x: number, z: number): number => this.island.land.height(x, z);
  dry = (x: number, z: number): boolean => this.ground(x, z) > DRY;
  dressed = (m: THREE.Material): void => void hazy(m);
  ratio = (r: number): void => this.island.ratio(r);

  moment(time: number, at: THREE.Vector3): void {
    this.island.moment(time, at);
  }
}

/** Over the beach, for those who fly: they take more room, and one looks up at them. */
class Sky extends Shore {
  override readonly room = 1.2;
  readonly level = 3.4;
}

const over = (Here: typeof Shore) => ({ land, worn }: Beach): Somewhere => ({ worn: Object.fromEntries(Object.entries(worn).map(([place, w]) => [place, w.worn])), made: (skins) => new Here(skins, isle(land)) });
/** The beach of this island. */
export const shore = over(Shore);
export const sky = over(Sky);
