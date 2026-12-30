// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The reefs as they are drawn: each grows tile by tile as it builds, and a ruin loses its tiles one by one.
import * as THREE from 'three';
import { drawn } from '../../creatures/drawn';
import { smooth } from '../../world/land';
import { hazy } from '../../world/looks';
import type { Lace } from '../../silica/lace';
import type { Grown } from '../../silica/lace.worker';
import LaceWorker from '../../silica/lace.worker?worker';
import { lookOf } from '../../silica/look';
import { metres } from '../country';
import { breadth, type Reef, ripe } from '../reefs';

const CLOSE = 16; // metres from which the fine ones are drawn
const SHADED = 70; // and from which they cast a shadow
const PALE = new THREE.Color('#d9d2c3'); // what is left when nothing lives in it
const KEPT = 120; // skeletons remembered, also of those that are gone
type Uniforms = { grown: { value: number }; left: { value: number }; dead: { value: number }; pale: { value: THREE.Color }; tint0: { value: THREE.Color }; tint2: { value: THREE.Color } };
type Stand = { steps: number; near: THREE.BufferGeometry; far: THREE.BufferGeometry; mesh: THREE.Mesh; uniforms: Uniforms; sent: boolean };

const FALLS = `float falls=fract(sin(dot(root,vec3(12.99,78.23,37.72)))*43758.5)*.55+.45*rest_p.y; // the highest tiles, and some by chance, go first
if(falls>left*1.02)discard;`;

const UP = new THREE.Vector3(0, 1, 0);

/** How something so wide stands on the ground there: it leans with the slope, as low as the lowest place around its foot. */
export function footing(ground: (x: number, z: number) => number, x: number, z: number, wide: number): { y: number; up: THREE.Vector3 } {
  const here = ground(x, z);
  const [east, south] = [ground(x + wide, z) - ground(x - wide, z), ground(x, z + wide) - ground(x, z - wide)].map((d) => d / (2 * wide)) as [number, number];
  let least = 0;
  for (let a = 0; a < 12; a++) {
    const [dx, dz] = [wide * Math.cos((a * Math.PI) / 6), wide * Math.sin((a * Math.PI) / 6)];
    least = Math.min(least, ground(x + dx, z + dz) - here - east * dx - south * dz);
  }
  return { y: here + Math.max(least, -wide * 0.6) - 0.06, up: new THREE.Vector3(-east, 1, -south).normalize() };
}

export class Grove {
  private stands = new Map<number, Stand>();
  private asked = new Set<number>();
  private queue: Reef[] = [];
  private busy = false;
  private worker = new LaceWorker();
  private wanted: Reef[] = [];

  constructor(private scene: THREE.Scene, private ground: (x: number, z: number) => number) {
    this.worker.onmessage = ({ data }: MessageEvent<Grown>) => {
      this.busy = false;
      const reef = this.queue.shift()!;
      this.stands.set(data.id, this.raise(reef, data));
      this.next();
    };
  }

  /** Those that stand at one moment, seen from `eye`. */
  show(all: readonly Reef[], eye: THREE.Vector3): void {
    if (all !== this.wanted) {
      this.wanted = all as Reef[];
      const here = new Set(all.map((r) => r.id));
      for (const [id, s] of this.stands) s.mesh.visible = here.has(id);
      for (const r of all) {
        if (this.asked.has(r.id)) continue;
        this.asked.add(r.id);
        this.queue.push(r);
      }
      this.next();
      this.forget(here);
    }
    let sending = false; // one fine one goes to the graphics card at a time, or all of them would stop the page as one arrives
    for (const r of all) {
      const s = this.stands.get(r.id);
      if (!s) continue;
      const { mesh, uniforms: u } = s;
      const [x, z] = [metres(r.x), metres(r.y)];
      const wide = breadth(r.most);
      mesh.visible = true;
      // from the air it is shown a little larger than it is, but not so that it hides who lives there
      const { y, up } = footing(this.ground, x, z, wide * 0.7);
      mesh.position.set(x, y, z);
      mesh.quaternion.setFromUnitVectors(UP, up);
      const far = eye.distanceTo(mesh.position);
      mesh.scale.setScalar(wide * (1 + 0.5 * smooth(45, 115, far)));
      mesh.castShadow = far < SHADED;
      const fine = far < CLOSE + wide && (s.sent || !sending);
      if (fine && !s.sent) sending = s.sent = true;
      mesh.geometry = fine ? s.near : s.far;
      u.grown.value = (s.steps + 6) * smooth(0, 0.75, r.most / ripe(r.genes));
      u.left.value = r.died ? r.mass / r.most : 2;
      u.dead.value = r.died ? 1 : 0;
    }
  }

  /** The nearest of them first. */
  private next(): void {
    if (this.busy || !this.queue.length) return;
    const here = new Set(this.wanted.map((r) => r.id));
    const at = this.queue.findIndex((r) => here.has(r.id));
    if (at < 0) {
      for (const r of this.queue) this.asked.delete(r.id);
      this.queue = [];
      return;
    }
    this.queue.unshift(...this.queue.splice(at, 1));
    this.busy = true;
    const [r] = this.queue as [Reef];
    this.worker.postMessage({ id: r.id, look: lookOf(r.line, r.genes) });
  }

  private raise(reef: Reef, { near, far, steps }: Grown): Stand {
    const { colours } = lookOf(reef.line, reef.genes);
    const [tint0, tint2] = [colours[0]!, colours[2]!].map(([h, s, l]) => new THREE.Color().setHSL(h!, s!, l!)) as [THREE.Color, THREE.Color];
    const uniforms: Uniforms = { grown: { value: 0 }, left: { value: 2 }, dead: { value: 0 }, pale: { value: PALE }, tint0: { value: tint0 }, tint2: { value: tint2 } };
    const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => 'reef';
    m.onBeforeCompile = (s) => {
      this.growth(s, uniforms);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `${FALLS}
diffuseColor.rgb=mix(tint0,tint2,what.x>.5?smoothstep(.2,1.,length(rest_p)):.75*smoothstep(.35,.95,what.y));diffuseColor.rgb=mix(diffuseColor.rgb,pale,dead*.88);`);
      drawn(s, '(rest_p.z+rest_p.y*.8)*17.');
    };
    const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    shade.customProgramCacheKey = () => 'reef shade';
    shade.onBeforeCompile = (s) => {
      this.growth(s, uniforms);
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', FALLS);
    };
    const [fine, plain] = this.geometries([near, far]);
    const mesh = new THREE.Mesh(plain, hazy(m));
    mesh.customDepthMaterial = shade;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    mesh.visible = false;
    this.scene.add(mesh);
    return { steps, near: fine!, far: plain!, mesh, uniforms, sent: false };
  }

  private growth(s: THREE.WebGLProgramParametersWithUniforms, uniforms: Uniforms): void {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 from;attribute float born;attribute vec2 kind;uniform float grown;varying vec3 rest_p;varying vec2 what;flat varying vec3 root;')
      .replace('#include <begin_vertex>', 'vec3 transformed=mix(from,position,smoothstep(0.,1.,(grown-born)/5.));rest_p=position;what=kind;root=from;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 tint0,tint2,pale;uniform float left,dead;varying vec3 rest_p;varying vec2 what;flat varying vec3 root;');
  }

  /** Both made one wide, with their foot on the ground. */
  private geometries(all: Lace[]): THREE.BufferGeometry[] {
    const p = all[0]!.position;
    let [low, wide] = [Infinity, 0];
    const kind = all[0]!.kind;
    let [cx, cz, n] = [0, 0, 0];
    for (let k = 0; k < p.length; k += 3) if (!kind[(k / 3) * 2]) [low, cx, cz, n] = [Math.min(low, p[k + 1]!), cx + p[k]!, cz + p[k + 2]!, n + 1];
    [cx, cz] = [cx / n, cz / n];
    for (let k = 0; k < p.length; k += 3) if (!kind[(k / 3) * 2]) wide = Math.max(wide, Math.hypot(p[k]! - cx, p[k + 2]! - cz));
    return all.map((l) => {
      for (const a of [l.position, l.from]) for (let k = 0; k < a.length; k += 3) [a[k], a[k + 1], a[k + 2]] = [(a[k]! - cx) / wide, (a[k + 1]! - low) / wide, (a[k + 2]! - cz) / wide];
      const g = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['from', 3], ['born', 1], ['kind', 2]] as const) g.setAttribute(name, new THREE.BufferAttribute(l[name], size));
      g.setIndex(new THREE.BufferAttribute(l.index, 1));
      g.computeBoundingSphere();
      return g;
    });
  }

  private forget(here: Set<number>): void {
    for (const [id, s] of this.stands) {
      if (this.stands.size <= KEPT) return;
      if (here.has(id)) continue;
      s.mesh.removeFromParent();
      s.near.dispose();
      s.far.dispose();
      (s.mesh.material as THREE.Material).dispose();
      s.mesh.customDepthMaterial!.dispose();
      this.stands.delete(id);
      this.asked.delete(id);
    }
  }

  close(): void {
    this.worker.terminate();
  }
}
