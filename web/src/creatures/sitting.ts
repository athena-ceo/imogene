// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Creatures sitting for their portrait: a place by the sea, steps to stand on, a halo, and who stands where.
import * as THREE from 'three';
import { chance } from '../world/land';
import { Animal } from './animal';
import type { Rows } from './family';
import { SIZE, framed } from './frame';
import { head } from './mouth';
import { type Sitter, portrait } from './portraits';
import { type Place, Setting, type Somewhere } from './setting';
import type { Named } from './wardrobe';

type Seat = { x: number; y: number; z: number; tall: number; turn: number };
const UNIT = 2; // metres of the island to one of the steps
const ANGLE = 24;
const WIDE = [1.6, 2.2, 3.1] as const; // the steps, from the middle
const AROUND = [0, 0.7, -0.6, 2.6]; // from where they are seen, one pose after the other
const LOW = 0.12; // the first of them
const CLEAR = 0.72; // of the height of those in front, by which the next stand above them
const BACK = -1.2;
/** How each generation sits: how far from the middle, how far apart, over how much at most, and how tall. */
const ROWS = {
  young: { far: 2.7, apart: 0.907, wide: 2.95, tall: 0.98 },
  parents: { far: 1.95, apart: 2, wide: 2, tall: 1.45 },
  grand: { far: 1.13, apart: 1.6, wide: 2.1, tall: 1.7 },
} as const;
const CROWDED = 0.72; // the least of its height that one keeps beside many others

export class Sitting {
  private readonly camera: THREE.PerspectiveCamera;
  private stage = new THREE.Group();
  private built: THREE.Object3D[] = [];
  private sitters: { animal: Animal; seat: Seat; looks: number; phase: number }[] = [];
  private flat: Place;
  private time = 0;
  private frame = 0;
  private last = 0;
  private gone = new AbortController();
  private watcher = new ResizeObserver(() => this.fit());

  /** `wardrobe` is all that those who may sit are wearing. */
  static async open(stage: HTMLElement, where: Somewhere, wardrobe: readonly Named[], onLost: () => void): Promise<Sitting> {
    return new Sitting(stage, await Setting.open(where, wardrobe, 512), onLost);
  }

  private constructor(private window: HTMLElement, private setting: Setting, onLost: () => void) {
    const { place } = setting;
    this.camera = setting.eye(ANGLE);
    this.camera.aspect = SIZE.w / SIZE.h;
    // a flat floor in the same light; the place itself is moved on by `moment`
    this.flat = { scene: place.scene, home: new THREE.Vector3(), facing: 0, far: place.far, room: place.room, obstacles: [], ground: () => 0, dry: () => true, dressed: (m) => place.dressed(m), ratio: () => undefined, moment: () => undefined };
    this.stage.position.copy(place.home).y += 0.1;
    this.stage.scale.setScalar(UNIT);
    place.scene.add(this.stage);
    window.append(this.canvas);
    this.canvas.addEventListener('webglcontextlost', onLost, { once: true, signal: this.gone.signal });
    this.watcher.observe(window);
  }

  private get canvas(): HTMLCanvasElement {
    return this.setting.renderer.domElement;
  }

  private fit(): void {
    const { width, height } = this.window.getBoundingClientRect();
    if (!width) return;
    this.setting.resize(Math.round(width), Math.round(height), Math.min(2, devicePixelRatio));
    this.moment(0);
  }

  /** Its face, to choose it by. */
  async face(s: Sitter): Promise<string | null> {
    const taken = portrait(this.setting, s);
    this.fit();
    return taken;
  }

  /** What is seen, with its frame, at the size it is kept. */
  taken(frame: HTMLCanvasElement): Promise<Blob> {
    this.setting.resize(SIZE.w, SIZE.h, 1);
    this.moment(0);
    const picture = framed(this.canvas, frame);
    this.fit();
    return picture;
  }

  /** They breathe and blink for as long as they sit. */
  start(): void {
    const next = (now: number): void => {
      this.frame = requestAnimationFrame(next);
      this.moment(Math.min(0.05, (now - this.last) / 1000));
      this.last = now;
    };
    this.last = performance.now();
    this.frame = requestAnimationFrame(next);
  }

  close(): void {
    cancelAnimationFrame(this.frame);
    this.gone.abort();
    this.watcher.disconnect();
    this.clear();
    this.setting.close();
  }

  /** Pale stone, with its image in relief and none of its colours: a creature stands out from it whatever it wears. */
  private relief(skin: string, colour: string, glow: number): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ bumpMap: this.setting.skins.skin(skin).bumpMap!, bumpScale: 9, color: colour, roughness: 0.8, emissive: colour, emissiveIntensity: glow });
    this.setting.place.dressed(m);
    return m;
  }

  private build(steps: readonly (readonly [number, number])[], alone: boolean, skin: string, halo: { y: number; wide: number }): void {
    for (const o of this.built.splice(0)) o.removeFromParent();
    const add = (o: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => {
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      this.stage.add(o);
      this.built.push(o);
      return o;
    };
    const stone = this.relief(skin, '#e6c3aa', 0.3);
    const gold = new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.35, metalness: 0.2, emissive: '#7a4a10', emissiveIntensity: 0.5 });
    this.setting.place.dressed(gold);
    for (const [wide, high] of steps) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(wide, wide, high + 1, 96, 1, false, Math.PI), stone), 0, high / 2 - 0.5, alone ? 0 : BACK);
      add(new THREE.Mesh(new THREE.TorusGeometry(wide, 0.028, 10, 128).rotateX(Math.PI / 2), gold), 0, high, alone ? 0 : BACK);
    }
    const back = alone ? -1.7 : BACK - 1.35;
    // a wheel of tiles, in its own image
    const disc = add(new THREE.Mesh(new THREE.CircleGeometry(halo.wide * 0.8, 96), this.relief(skin, '#f6d3a0', 0.45)), 0, halo.y, back - 0.03);
    disc.castShadow = false;
    const n = 36;
    const tile = new THREE.BoxGeometry(halo.wide * 0.13, halo.wide * 0.115, 0.06);
    const pale = new THREE.MeshStandardMaterial({ color: '#f3d9c4', roughness: 0.5, emissive: '#a88570', emissiveIntensity: 0.6 });
    const coral = new THREE.MeshStandardMaterial({ color: '#ee6a4d', roughness: 0.5, emissive: '#8a2c1b', emissiveIntensity: 0.6 });
    for (const m of [pale, coral]) this.setting.place.dressed(m);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const t = add(new THREE.Mesh(tile, i % 3 ? pale : coral), Math.cos(a) * halo.wide * 0.9, halo.y + Math.sin(a) * halo.wide * 0.9, back);
      t.rotation.z = a + Math.PI / 2;
    }
    for (const r of [0.81, 1]) add(new THREE.Mesh(new THREE.TorusGeometry(halo.wide * r, 0.035, 10, 128), gold), 0, halo.y, back);
  }

  /** Seat someone, at the size the seat asks for, whatever its own. */
  private seat({ born, skin: wears }: Sitter, seat: Seat, looks: number, happy: number, phase: number): { animal: Animal; high: number } {
    const { skins } = this.setting;
    const a = new Animal(born.creature, born.flesh, born.way, skins, wears.id, this.flat, [], [], [0, 0, 0], 0, 1 + phase);
    const skin = a.skin as THREE.SkinnedMesh;
    skin.bindMode = 'detached';
    skin.bindMatrixInverse.identity();
    a.mouth.smile.value = 1;
    a.mouth.open.value = 0.06 + 0.2 * happy;
    a.lid(0.2 + 0.25 * happy, 0.3 + 0.25 * happy);
    for (let i = 0; i < 45; i++) a.sit(0.05);
    const box = new THREE.Box3().setFromArray([...a.life.at]);
    const [size, middle] = [box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3())];
    const wide = Math.abs(Math.cos(seat.turn)) * size.x + Math.abs(Math.sin(seat.turn)) * size.z;
    const scale = seat.tall / Math.max(size.y, wide * 0.92);
    const off = new THREE.Vector3(middle.x, box.min.y, middle.z * 0.8 + box.max.z * 0.2).multiplyScalar(scale).applyAxisAngle(new THREE.Vector3(0, 1, 0), seat.turn);
    a.group.scale.setScalar(scale);
    a.group.rotation.y = seat.turn;
    a.group.position.set(seat.x, seat.y, seat.z).sub(off);
    this.stage.add(a.group);
    this.sitters.push({ animal: a, seat, looks, phase });
    return { animal: a, high: size.y * scale };
  }

  private clear(): void {
    for (const { animal } of this.sitters.splice(0)) animal.close();
  }

  private stand(around: number, from: THREE.Vector3, to: THREE.Vector3): void {
    this.stage.rotation.y = this.setting.place.facing + around;
    this.stage.updateMatrixWorld(true);
    this.camera.position.copy(this.stage.localToWorld(from));
    this.camera.lookAt(this.stage.localToWorld(to));
    this.camera.updateMatrixWorld(true);
    this.camera.updateProjectionMatrix();
  }

  /** One alone, on a round stone. */
  alone(m: Sitter, pose: number): void {
    this.clear();
    const c = chance(pose * 31 + 5);
    c();
    const turn = (pose % 2 ? 1 : -1) * (0.45 + 0.35 * c());
    const { animal: a, high } = this.seat(m, { x: 0, y: 0.42, z: 0, tall: 2.3, turn }, 0, pose ? c() : 0.35, pose);
    const top = this.brow(a);
    this.build([[1.35, 0.42], [1.8, 0.14]], true, m.skin.id, { y: Math.max(1.25, Math.min(2.1, top.y)), wide: 1.45 });
    this.stand(AROUND[pose % AROUND.length]!, new THREE.Vector3(0, 1.75, 9.2 + Math.min(1, high / 2)), new THREE.Vector3(0, 0.62 + Math.min(1, high / 2) * 0.68, 0));
    this.settle();
  }

  /** The whole family: the oldest at the top, their children below, and the young in front, by steps in one's own image. */
  family({ grand, parents, young }: Rows<Sitter>, skin: Named, pose: number): void {
    this.clear();
    const c = chance(pose * 17 + 3);
    c();
    let floor = 0; // where those of a row stand, and how high the ones in front of them reach
    let reach = 0;
    const steps: [number, number][] = [];
    const row = (list: Sitter[], { far, apart, wide, tall }: (typeof ROWS)[keyof typeof ROWS], looks: (i: number) => number, happy: () => number): void => {
      if (!list.length) return;
      const each = Math.min(apart, wide / Math.max(1, list.length - 1));
      floor = steps.length ? floor + CLEAR * reach : LOW;
      reach = Math.max(
        ...list.map((s, i) => {
          const x = (i - (list.length - 1) / 2) * each;
          const seat = { x, y: floor, z: BACK + Math.sqrt(far * far - x * x), tall: tall * Math.max(CROWDED, each / apart), turn: -Math.sign(x) * (0.38 + 0.4 * c()) };
          return this.seat(s, seat, looks(i), happy(), pose * 10 + i + tall * 7).high;
        }),
      );
      steps.unshift([WIDE[2 - steps.length]!, floor]);
    };
    const mixed = young.map((m) => ({ m, k: pose ? c() : 0 })).sort((p, q) => p.k - q.k).map(({ m }) => m);
    row(mixed, ROWS.young, () => 0, () => c());
    row(parents, ROWS.parents, (i) => (pose % 3 === 2 && i ? 1 : 0), () => 0.3 + 0.5 * c());
    row(grand, ROWS.grand, () => (pose % 2 ? 1 : 0), () => 0.75);
    this.build(steps, false, skin.id, { y: floor + 1, wide: 1.75 });
    this.stand(AROUND[pose % AROUND.length]!, new THREE.Vector3(0, floor + 1.5, (grand.length ? 12.6 : 10.8) + Math.max(0, floor - 1.2) * 1.6), new THREE.Vector3(0, floor * 0.55 + 0.5, 0));
    this.settle();
  }

  private brow(a: Animal): THREE.Vector3 {
    const r = head(a.body).rings[0]! * 12;
    a.group.updateMatrix();
    return new THREE.Vector3().fromArray(a.life.at, r).applyMatrix4(a.group.matrix);
  }

  private settle(): void {
    this.stage.updateMatrixWorld(true);
    for (const s of this.sitters) {
      // at whoever takes the picture, or fondly at the young
      const to = s.looks ? this.stage.localToWorld(new THREE.Vector3(s.seat.x * 0.4, 0.4, 1.4)) : this.camera.position.clone();
      s.animal.gaze = s.animal.group.worldToLocal(to);
    }
    this.moment(0.02);
  }

  private moment(dt: number): void {
    this.time += dt;
    for (const { animal } of this.sitters) animal.sit(dt);
    this.setting.place.moment(this.time, this.stage.position);
    this.setting.draw(this.camera);
  }
}
