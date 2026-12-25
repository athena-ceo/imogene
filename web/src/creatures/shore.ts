// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The beach of the island, as somewhere creatures live: the same island people walk on, with its ground, its plants and its sun.
import * as THREE from 'three';
import { Island } from '../world/island';
import { hazy } from '../world/looks';
import { ROLES } from '../world/places';
import type { Skins } from '../world/skins';
import type { Place } from './setting';

const HOME = { x: 6, z: 53 };
const DRY = 0.25; // metres above the sea that creatures keep to

export class Shore implements Place {
  static readonly worn = ROLES;
  private island: Island;
  readonly far = 900;
  readonly home: THREE.Vector3;

  constructor(skins: Skins<string>) {
    this.island = new Island(skins);
    this.home = new THREE.Vector3(HOME.x, this.ground(HOME.x, HOME.z), HOME.z);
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
