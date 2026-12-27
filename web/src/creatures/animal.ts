// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One creature on the screen: its life, its skin, and its eyes.
import * as THREE from 'three';
import type { Skins } from '../world/skins';
import { chance } from './exact';
import { type Flesh, Pose } from './flesh';
import type { Creature } from './genes';
import { type Body, grow } from './growth';
import { type Level, Life, STEP } from './life';
import type { Place } from './setting';
import { steer, tempo } from './steer';

type Point = readonly [number, number, number];
const TURNS = { water: 0.55, land: 1.1 }; // radians a second, at most
const STROLL = 0.8; // of the pace at which it goes fastest: nothing chases it yet
const HELPED = 1.4; // metres a second
const PATIENCE = 2; // seconds in which one who walks should have got somewhere
const MENDING = 0.6; // seconds
const FOLDS = 0.42; // how far the form of an image pushes the skin, against how thick the body is there

/** An image laid over a body from the side, from above and from the front, each where it is seen best. Both flanks are
 * alike, as an animal's are. */
export const LAID = `vec3 laid_t(vec3 n){vec3 t=pow(abs(n),vec3(5.));return t/(t.x+t.y+t.z);}
vec3 laid_p(vec3 p){return vec3(abs(p.x),p.y,p.z)*laid+.5;}`;

/** An eye, its pole looking away from its stalk. */
export function eyeball(round = 28): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, round, Math.round(round * 0.7)).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  const colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const z = -p.getZ(i);
    const c = new THREE.Color(z > 0.8 ? '#0b0a18' : z > 0.52 ? '#e9a13b' : z > 0.44 ? '#1a1230' : '#f6e3c8');
    c.toArray(colours, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}

/** Where the eyes of a body at rest are, and the ring that carries each. */
export function sockets({ eyes, points }: Body): { ring: number; home: THREE.Matrix4 }[] {
  return eyes.map(({ ring, size }) => {
    const v = (k: number): THREE.Vector3 => new THREE.Vector3().fromArray(points, ring * 12 + k * 3);
    const middle = v(0).add(v(2)).multiplyScalar(0.5);
    const right = v(0).sub(v(2)).normalize();
    const up = v(1).sub(v(3)).normalize();
    const out = up.clone().cross(right);
    // it looks along its stalk, and a little ahead
    const ahead = out.clone().add(new THREE.Vector3(0, 0, 0.7)).normalize();
    const home = new THREE.Matrix4().lookAt(new THREE.Vector3(), ahead, new THREE.Vector3(0, 1, 0));
    home.scale(new THREE.Vector3().setScalar(size * 1.35)).setPosition(middle.addScaledVector(out, size * 0.35));
    return { ring, home };
  });
}

export class Animal {
  readonly group = new THREE.Group();
  readonly skin: THREE.Mesh;
  readonly body: Body;
  readonly life: Life;
  private pose: Pose;
  private bones: THREE.Skeleton;
  private cloth = { worn: { value: null as THREE.Texture | null }, high: { value: null as THREE.Texture | null }, laid: { value: 1 } };
  private eyes: { mesh: THREE.Mesh; ring: number; home: THREE.Matrix4 }[] = [];
  private spare = 0;
  aim = new THREE.Vector3();
  readonly going = new THREE.Vector3();
  private last = new THREE.Vector3();
  private rethink = 0;
  private called = false;
  private since = { at: new THREE.Vector3(), left: PATIENCE * 2, mending: 0 };
  private random: () => number;
  /** How far from the middle of the pool it may wander, and how high. */
  range = { far: 7, low: 1.6, high: 5.5 };
  home = new THREE.Vector3();

  constructor(readonly creature: Creature, private made: Flesh, private way: Level, private skins: Skins<string>, public wearing: string, private place: Place, private everyone: readonly Animal[], private herd: readonly Animal[], spot: Point, facing: number, seed: number) {
    this.random = chance(seed);
    this.body = grow(creature);
    this.life = new Life(this.body, spot, facing, place.ground);
    this.pose = new Pose(this.body);
    const { rings } = this.body;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(made.position.slice(), 3));
    g.setIndex(new THREE.BufferAttribute(made.index, 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(made.rings, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(made.weights, 4));

    const m = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.cloth, { bumps: { value: this.body.size * 0.035 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rest_p,rest_n;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrest_p=position;rest_n=normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 rest_p,rest_n;uniform sampler2D worn,high;uniform float laid,bumps;${LAID}
vec4 cloth(sampler2D m,vec3 p,vec3 t){vec3 q=laid_p(p);return texture2D(m,q.zy)*t.x+texture2D(m,q.xz)*t.y+texture2D(m,q.xy)*t.z;}`,
        )
        .replace(
          '#include <map_fragment>',
          `vec3 rest=normalize(rest_n),laid_w=laid_t(rest);
diffuseColor.rgb*=pow(cloth(worn,rest_p,laid_w).rgb,vec3(.86))*1.12;
// paler underneath, as most animals are
diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,vec3(1.,.86,.74),.5),smoothstep(-.25,-.95,rest.y)*.75);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `{float h=cloth(high,rest_p,laid_w).r;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);
normal=normalize(abs(d)*normal-sign(d)*bumps*(dFdx(h)*r1+dFdy(h)*r2));}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `{float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.6);totalEmissiveRadiance+=(diffuseColor.rgb*.75+vec3(.1,.16,.17))*rim*.55;}`,
        );
    };
    place.dressed(m);
    const mesh = new THREE.SkinnedMesh(g, m);
    const bone = new THREE.Bone();
    this.bones = new THREE.Skeleton(rings.map(() => bone));
    this.bones.update = () => {
      if (this.bones.boneTexture) this.bones.boneTexture.needsUpdate = true;
    };
    mesh.bind(this.bones, new THREE.Matrix4());
    this.bones.computeBoneTexture(); // a square of numbers, a little larger than what the rings fill
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.animal = this;
    this.skin = mesh;
    this.wear(wearing);
    this.group.add(mesh);
    this.look();
    this.show();
    this.last.fromArray(this.life.centre());
  }

  /** Puts an image on, in place of the one it has: its colours, and its form in the flesh. */
  wear(name: string): void {
    this.wearing = name;
    const { map, bumpMap } = this.skins.skin(name);
    const laid = this.creature.grain / (1.1 * this.body.size);
    this.cloth.worn.value = map;
    this.cloth.high.value = bumpMap;
    this.cloth.laid.value = laid;
    this.fold(this.skins.field(this.skins.wearing(name)), laid);
  }

  /** The form of its image stands out on it, from the smooth body it was made with. */
  private fold(form: (x: number, y: number) => number, laid: number): void {
    const g = this.skin.geometry;
    const follow = this.made.rings;
    (g.getAttribute('position') as THREE.BufferAttribute).copyArray(this.made.position).needsUpdate = true;
    g.computeVertexNormals();
    const [p, n] = [g.getAttribute('position') as THREE.BufferAttribute, g.getAttribute('normal')];
    const mirrored = (v: number): number => 1 - Math.abs((((v % 2) + 2) % 2) - 1); // as the texture repeats
    const at = (u: number, v: number): number => form(mirrored(u + 0.5) * 2 - 1, mirrored(v + 0.5) * 2 - 1);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [Math.abs(p.getX(i)) * laid, p.getY(i) * laid, p.getZ(i) * laid];
      const t = [n.getX(i), n.getY(i), n.getZ(i)].map((v) => Math.abs(v) ** 5) as [number, number, number];
      const ring = this.body.rings[follow[i * 4]!]!;
      const push = ((at(z, y) * t[0] + at(x, z) * t[1] + at(x, y) * t[2]) / (t[0] + t[1] + t[2]) - 0.5) * FOLDS * Math.min(ring.w, ring.h);
      p.setXYZ(i, p.getX(i) + n.getX(i) * push, p.getY(i) + n.getY(i) * push, p.getZ(i) + n.getZ(i) * push);
    }
    g.computeVertexNormals();
  }

  private look(): void {
    if (!this.body.eyes.length) return;
    const g = eyeball();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 });
    this.place.dressed(m);
    for (const { ring, home } of sockets(this.body)) {
      const mesh = new THREE.Mesh(g, m);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.eyes.push({ mesh, ring, home });
      this.group.add(mesh);
    }
  }

  get size(): number {
    return this.body.size;
  }

  get at(): THREE.Vector3 {
    return this.last;
  }

  /** Live for so many seconds. */
  moment(dt: number): void {
    this.spare = Math.min(this.spare + dt, 0.1);
    while (this.spare >= STEP) {
      this.life.step();
      this.spare -= STEP;
      this.wander();
    }
    this.show();
  }

  /** Which way it is going. A step on land throws a body about, so there it is known from its first trial: this body,
   * facing this way, goes that way. */
  private head(now: THREE.Vector3): void {
    if (this.body.afloat) {
      this.going.lerp(now, 0.012);
      return;
    }
    const [c, s] = this.life.facing();
    const [x, z] = this.way;
    this.going.set(x * c - z * s, 0, x * s + z * c).normalize();
  }

  /** It moves by its own muscles. Only which way it faces is helped along, so that it goes somewhere
   * and stays on its feet. */
  private wander(): void {
    const now = new THREE.Vector3().fromArray(this.life.centre());
    this.head(now.clone().sub(this.last).divideScalar(STEP));
    this.last.copy(now);
    this.rethink -= STEP;
    const [first] = this.herd;
    if (first && first !== this) this.aim.copy(first.aim); // a herd goes to one place
    else if (this.rethink < 0 || now.distanceTo(this.aim) < 1) this.choose();
    const { afloat } = this.body;
    const wish = steer(this, this.aim, this.herd, this.everyone.filter((a) => !this.herd.includes(a)), this.place.obstacles);
    this.life.tempo = afloat ? 1 : STROLL * tempo(this, this.herd);
    let turns = afloat ? TURNS.water : TURNS.land;
    if (!afloat) {
      wish.y = this.going.y = 0;
      const ahead = this.going.clone().normalize().multiplyScalar(this.size * 0.7 + 2).add(now);
      // at the edge of where it may live it is called home, and helped along like a lamb until it is well inside
      if (!this.place.dry(now.x, now.z)) this.called = true;
      else if (now.distanceTo(this.home) < this.range.far) this.called = false;
      if (this.called || !this.place.dry(ahead.x, ahead.z)) {
        wish.copy(this.home).sub(now).setY(0).normalize();
        turns *= 1.4;
      }
      if (this.called) this.life.shift(wish.x * HELPED * STEP, wish.z * HELPED * STEP);
      this.mend(now);
    }
    if (this.going.length() > 0.02 && this.life.time > 1.5) {
      const angle = Math.min(1, this.going.angleTo(wish)) * turns * STEP;
      const axis = afloat ? this.going.clone().cross(wish) : new THREE.Vector3(0, Math.sign(this.going.z * wish.x - this.going.x * wish.z), 0);
      if (axis.lengthSq() > 1e-9) this.life.turnBy(axis.normalize().toArray() as unknown as Point, angle);
    }
    const up = new THREE.Vector3(...this.life.upward());
    if (afloat ? Math.abs(this.creature.poise) < 0.7 : up.y < 0.7) {
      const right = up.clone().cross(new THREE.Vector3(0, 1, 0));
      const much = up.y < 0 ? 1 : right.length();
      if (right.lengthSq() < 0.01 && up.y < 0) right.set(1, 0, 0); // quite upside down, any side will do
      if (right.lengthSq() > 1e-6) this.life.turnBy(right.normalize().toArray() as unknown as Point, (afloat ? 0.5 : 2) * STEP * much);
      if (!afloat && up.y < 0.3) this.life.raise(0.35);
      if (!afloat && up.y > 0.1 && up.y < 0.6) this.life.mend(0.06); // it catches itself before it rolls away
    }
  }

  /** One who walks and gets nowhere has a limb folded under it: it stretches, and stands as it did at first. */
  private mend(now: THREE.Vector3): void {
    const { since } = this;
    if (since.mending > 0) {
      since.mending -= STEP;
      this.life.mend(0.12);
    }
    since.left -= STEP;
    if (since.left > 0) return;
    const usual = Math.hypot(...this.way) * STROLL * PATIENCE;
    if (now.distanceTo(since.at) < usual * 0.25) since.mending = MENDING;
    since.at.copy(now);
    since.left = PATIENCE;
  }

  /** Somewhere else to go. */
  private choose(): void {
    const { far, low, high } = this.range;
    for (let tries = 0; tries < 12; tries++) {
      const a = this.random() * 6.28;
      const r = far * Math.sqrt(this.random());
      this.aim.set(Math.cos(a) * r, this.body.afloat ? low + (high - low) * this.random() : 0, Math.sin(a) * r).add(this.home);
      if (this.place.dry(this.aim.x, this.aim.z)) break;
    }
    if (!this.body.afloat) this.aim.y = this.last.y;
    this.rethink = 14;
  }

  private show(): void {
    const out = this.bones.boneMatrices!;
    this.pose.write(this.life.at, out);
    for (const { mesh, ring, home } of this.eyes) {
      mesh.matrix.fromArray(out, ring * 16).multiply(home);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }

  close(): void {
    this.skin.geometry.dispose();
    this.bones.dispose();
    this.group.removeFromParent();
  }
}
