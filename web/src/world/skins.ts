// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From an image to a surface. The three parts of an image are what a surface needs: its form is the relief, its colour is
// the colour, and its light gives way to the sun of the place it is in.
import * as THREE from 'three';
import { Engine, type Photo } from '../drawing/engine';
import { type Life, LivingEngine } from '../drawing/living';
import { type Motion, moved } from '../drawing/motion';
import type { Call, Tree } from '../drawing/plan';
import type { Field } from './land';
import type { Role } from './places';

/** An image as the island needs it: with its photos, loaded before. */
export type Image = { formula: string; tree: Tree; motion: Motion; photos: readonly Photo[] };
export type Skin = { map: THREE.Texture; bumpMap: THREE.Texture };

const UNLIT = 0.9; // the light that leaves a colour as it is
const part = (tree: Tree, name: string): Call | undefined => ((tree as Call).slice(1) as Call[]).find((p) => p[0] === name);
/** A free image has no parts: all of it is colour, and what is light in it is high. */
const isFree = (tree: Tree): tree is Call => (tree as Call)[0] === 'free';
export const coloured = (tree: Tree): Tree => (isFree(tree) ? tree : ['image', part(tree, 'form')!, ['light', UNLIT], part(tree, 'colour')!]);
export const raised = (tree: Tree): Tree => ['image', isFree(tree) ? ['form', ['brightness', tree[1]!]] : part(tree, 'form')!, ['light', UNLIT], ['colour', ['grey', ['form']]]];

/** `Place` is the name of whatever wears an image: a place of the island, or a creature. */
export class Skins<Place extends string = Role> {
  private engine = new Engine(true);
  private known = new Map<string, { role: string; draw: () => void; map: THREE.Texture }>();
  private engines: Engine[] = [this.engine];
  private photos = new Map<Engine, readonly Photo[]>();
  private worn: Record<Place, Image>;

  /** `size` is that of an image on most things, in dots. */
  constructor(private renderer: THREE.WebGLRenderer, worn: Readonly<Record<Place, Image>>, readonly size = 1024) {
    this.worn = { ...worn };
  }

  /** Get the graphics card ready for every image, while the page goes on. */
  async prepare(): Promise<void> {
    await this.engine.prepare(Object.values<Image>(this.worn).flatMap(({ tree }) => [coloured(tree), raised(tree)]));
  }

  /** Give the graphics card back. */
  release(): void {
    for (const e of this.engines) e.release();
  }

  private with(engine: Engine, { photos }: Image): Engine {
    if (photos.length && this.photos.get(engine) !== photos) {
      engine.setPhotos([...photos]);
      this.photos.set(engine, photos);
    }
    return engine;
  }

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
  skin(role: Place, size = this.size): Skin {
    const make = (kind: 'map' | 'bumpMap'): THREE.Texture => {
      const key = `${role} ${kind}`;
      let known = this.known.get(key);
      if (!known) {
        const map = this.texture(this.engine, kind === 'map');
        const draw = (): void => {
          const image = this.worn[role];
          this.with(this.engine, image).large((kind === 'map' ? coloured : raised)(image.tree), size, size);
          this.keep(map);
        };
        draw();
        this.known.set(key, (known = { role, draw, map }));
      }
      return known.map;
    };
    return { map: make('map'), bumpMap: make('bumpMap') };
  }

  wearing(role: Place): Image {
    return this.worn[role];
  }

  /** Another image for everything of one kind, at once. */
  wear(role: Place, image: Image): void {
    this.worn[role] = image;
    for (const k of this.known.values()) if (k.role === role) k.draw();
  }

  /** Nothing wears it any longer: its room on the graphics card is given back. It is drawn again if it is worn again. */
  shed(role: Place): void {
    for (const [key, k] of this.known)
      if (k.role === role) {
        k.map.dispose();
        this.known.delete(key);
      }
  }

  /** An image that moves, its own way if no other is said: call what is returned at each moment. Each has an engine of its
   * own, where its tissue lives. */
  moving(role: Place, life: Life, size: number, motion?: Motion): { map: THREE.Texture; draw: (t: number) => void } {
    const engine = new LivingEngine();
    this.engines.push(engine);
    const map = this.texture(engine, true);
    let image: Image | undefined;
    const draw = (t: number): void => {
      if (image !== this.worn[role]) engine.settle();
      image = this.worn[role];
      this.with(engine, image);
      engine.moment(moved(coloured(image.tree), motion ?? image.motion, t), t, life, size, size);
      this.keep(map);
    };
    draw(0);
    return { map, draw };
  }

  private pixels(image: Image, as: (tree: Tree) => Tree, size: number): Uint8Array {
    this.with(this.engine, image).large(as(image.tree), size, size);
    const [whole] = this.engine.read(1, size, size, 1);
    return whole!;
  }

  /** The form of an image as heights, softened so that its 256 levels do not show as steps. */
  field(image: Image, size = 256): Field {
    const pixels = this.pixels(image, raised, size);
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
  colours(role: Place, size = 256): (x: number, y: number) => THREE.Color {
    const pixels = this.pixels(this.worn[role], coloured, size);
    return (x, y) => {
      const [i, j] = [x, y].map((w) => Math.min(size - 1, Math.max(0, Math.floor(((w + 1) / 2) * size)))) as [number, number];
      const k = (j * size + i) * 4;
      return new THREE.Color().setRGB(pixels[k]! / 255, pixels[k + 1]! / 255, pixels[k + 2]! / 255, THREE.SRGBColorSpace);
    };
  }
}
