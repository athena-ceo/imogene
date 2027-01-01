// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A place where creatures live, with its light, its ground and what they wear, ready to be drawn.
import * as THREE from 'three';
import { Ink } from '../world/looks';
import type { Obstacle } from '../world/land';
import { type Image, Skins } from '../world/skins';
import { BREATHING } from '../world/own';
import type { Ground } from './life';
import type { Named } from './wardrobe';

/** Somewhere creatures live. */
export type Place = {
  scene: THREE.Scene;
  /** Its middle, on the ground. */
  home: THREE.Vector3;
  /** Which way someone looks who comes from the sea, in radians: 0 is north. */
  facing: number;
  far: number;
  /** How much more room its creatures take than on the beach. */
  room: number;
  /** How high above its middle one looks, when not at those who walk. */
  level?: number;
  obstacles: Obstacle[];
  ground: Ground;
  dry: (x: number, z: number) => boolean;
  /** What its air, or its water, does to the look of a thing. */
  dressed: (m: THREE.Material) => void;
  ratio: (r: number) => void;
  moment: (time: number, at: THREE.Vector3) => void;
};
/** What such a place wears, and how it is made once that is ready. */
export type Somewhere = { worn: Readonly<Record<string, Image>>; made: (skins: Skins<string>) => Place };
export const cloth = ({ formula, tree, photos }: Named): Image => ({ formula, tree, photos, motion: BREATHING });
const NEAR = 0.1;

export class Setting {
  readonly ink: Ink;

  /** `dots` across an image on most things. */
  static async open(where: Somewhere, wardrobe: readonly Named[], dots: number): Promise<Setting> {
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const worn = { ...where.worn };
    for (const s of wardrobe) worn[s.id] = cloth(s);
    const skins = new Skins<string>(renderer, worn, dots);
    await skins.prepare();
    return new Setting(renderer, skins, where.made(skins));
  }

  private constructor(readonly renderer: THREE.WebGLRenderer, readonly skins: Skins<string>, readonly place: Place) {
    this.ink = new Ink(NEAR, place.far);
  }

  /** An eye that sees as far as there is something to see. */
  eye(angle: number): THREE.PerspectiveCamera {
    return new THREE.PerspectiveCamera(angle, 1, NEAR, this.place.far);
  }

  know(skin: Named): void {
    if (this.skins.wearing(skin.id)?.tree !== skin.tree) this.skins.wear(skin.id, cloth(skin));
  }

  resize(width: number, height: number, ratio: number): void {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.ink.resize(Math.round(width * ratio), Math.round(height * ratio), ratio);
    this.place.ratio(ratio);
  }

  draw(camera: THREE.Camera): void {
    this.ink.draw(this.renderer, this.place.scene, camera);
  }

  /** Give the graphics card back. */
  close(): void {
    this.skins.release();
    this.renderer.domElement.remove();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
