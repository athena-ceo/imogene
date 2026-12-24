// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From an image to a surface. The three parts of an image are what a surface needs: its form is the relief, its colour is
// the colour, and its light gives way to the sun of the place it is in.
import * as THREE from 'three';
import { Engine } from '../drawing/engine';
import { type Life, LivingEngine } from '../drawing/living';
import { type Motion, moved } from '../drawing/motion';
import type { Call, Tree } from '../drawing/plan';
import garden from './garden.json';
import type { Field } from './land';

export type Role = keyof typeof garden;
export type Kept = { name: string; formula: string; tree: Tree };
export const GARDEN = garden as unknown as Record<Role, Kept>;
export type Skin = { map: THREE.Texture; bumpMap: THREE.Texture };

const UNLIT = 0.9; // the light that leaves a colour as it is
const part = (tree: Tree, name: string): Call => ((tree as Call).slice(1) as Call[]).find((p) => p[0] === name)!;
export const coloured = (tree: Tree): Tree => ['image', part(tree, 'form'), ['light', UNLIT], part(tree, 'colour')];
export const raised = (tree: Tree): Tree => ['image', part(tree, 'form'), ['light', UNLIT], ['colour', ['grey', ['form']]]];

export class Skins {
  private engine = new Engine(true);
  private known = new Map<string, THREE.Texture>();

  constructor(private renderer: THREE.WebGLRenderer) {}

  private texture(engine: Engine, colour: boolean): THREE.Texture {
    const t = new THREE.Texture(engine.canvas);
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; // an image has no seam where it meets its reflection
    t.anisotropy = 8;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** What the engine has just drawn goes to the graphics card at once: its canvas is about to be used again. */
  private keep(t: THREE.Texture): void {
    t.needsUpdate = true;
    this.renderer.initTexture(t);
  }

  /** A whole image as a surface. */
  skin(role: Role, size = 1024): Skin {
    const make = (kind: 'map' | 'bumpMap'): THREE.Texture => {
      const key = `${role} ${kind}`;
      let t = this.known.get(key);
      if (!t) {
        t = this.texture(this.engine, kind === 'map');
        this.engine.large((kind === 'map' ? coloured : raised)(GARDEN[role].tree), size, size);
        this.keep(t);
        this.known.set(key, t);
      }
      return t;
    };
    return { map: make('map'), bumpMap: make('bumpMap') };
  }

  /** An image that moves: call what is returned at each moment. Each has an engine of its own, where its tissue lives. */
  moving(role: Role, motion: Motion, life: Life, size: number): { map: THREE.Texture; draw: (t: number) => void } {
    const engine = new LivingEngine();
    const map = this.texture(engine, true);
    const tree = coloured(GARDEN[role].tree);
    const draw = (t: number): void => {
      engine.moment(moved(tree, motion, t), t, life, size, size);
      this.keep(map);
    };
    draw(0);
    return { map, draw };
  }

  private pixels(tree: Tree, size: number): Uint8Array {
    this.engine.large(tree, size, size);
    const [whole] = this.engine.read(1, size, size, 1);
    return whole!;
  }

  /** The form of an image as heights, softened so that its 256 levels do not show as steps. */
  field(role: Role, size = 256): Field {
    const pixels = this.pixels(raised(GARDEN[role].tree), size);
    let now = Float32Array.from({ length: size * size }, (_, i) => pixels[i * 4]! / 255);
    const at = (v: Float32Array, x: number, y: number): number => v[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))]!;
    for (let pass = 0; pass < 6; pass++)
      now = now.map((_, i) => {
        const [x, y] = [i % size, Math.floor(i / size)];
        let sum = 0;
        for (let k = -2; k <= 2; k++) sum += pass % 2 ? at(now, x, y + k) : at(now, x + k, y);
        return sum / 5;
      });
    return (x, y) => {
      const [u, v] = [x, y].map((w) => ((w + 1) / 2) * (size - 1)) as [number, number];
      const [i, j, fx, fy] = [Math.floor(u), Math.floor(v), u % 1, v % 1];
      return (at(now, i, j) * (1 - fx) + at(now, i + 1, j) * fx) * (1 - fy) + (at(now, i, j + 1) * (1 - fx) + at(now, i + 1, j + 1) * fx) * fy;
    };
  }

  /** The colour of an image at any place, for things too small to wear it. */
  colours(role: Role, size = 256): (x: number, y: number) => THREE.Color {
    const pixels = this.pixels(coloured(GARDEN[role].tree), size);
    return (x, y) => {
      const [i, j] = [x, y].map((w) => Math.min(size - 1, Math.max(0, Math.floor(((w + 1) / 2) * size)))) as [number, number];
      const k = (j * size + i) * 4;
      return new THREE.Color().setRGB(pixels[k]! / 255, pixels[k + 1]! / 255, pixels[k + 2]! / 255, THREE.SRGBColorSpace);
    };
  }

  /** The image as it was kept, light and all. */
  portrait(role: Role, canvas: HTMLCanvasElement): void {
    this.engine.large(GARDEN[role].tree, canvas.width, canvas.height);
    canvas.getContext('2d')!.drawImage(this.engine.canvas, 0, 0);
  }
}
