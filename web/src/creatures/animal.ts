// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One creature on the screen: its life, its skin, and its eyes.
import * as THREE from 'three';
import type { Skins } from '../world/skins';
import { IRIS, PEN, drawn } from './drawn';
import { chance } from './exact';
import { type Flesh, Pose } from './flesh';
import type { Creature } from './genes';
import { type Body, grow } from './growth';
import { type Level, Life, STEP } from './life';
import { head, lips, MOUTHED } from './mouth';
import type { Place } from './setting';
import { steer, tempo } from './steer';

type Point = readonly [number, number, number];
const TURNS = { water: 0.55, land: 1.1 }; // radians a second, at most
const STROLL = 0.8; // of the pace at which it goes fastest: nothing chases it yet
const HELPED = 1.4; // metres a second
const RISES = 1.8; // metres that one who swims goes up, from where it has just enough room
const PAUSE = 5; // seconds for which arms are at work, at least
const GATHERING = 1.6; // how fast they open and come together, a second
const CLIMBS = 0.5; // radians from level, for one that swims along
const BENDS = 0.65; // and from upright, for one that swims upwards
const RESTS = 0.4; // of its rhythm, when it lets itself sink
const SLOWLY = 0.02; // of the way it wants to lean, in a step
const PATIENCE = 2; // seconds in which one who walks should have got somewhere
const MENDING = 0.6; // seconds
const SETTLING = 2; // seconds before its picture is taken
const BREATH = 0.07; // of the movement it walks with, when it sits for its portrait
const LIFT = 7; // metres a second, a second
const ROLLS = 0.75; // radians an eye may turn away from where it is set
const WIDE = 1.1; // radians from the middle of an eye to a lid that is quite open
const CALL = 1.4; // seconds that its mouth is open
const FOLDS = 0.42; // how far the form of an image pushes the skin, against how thick the body is there

/** An image laid over a body from the side, from above and from the front, each where it is seen best. Both flanks are
 * alike, as an animal's are. */
export const LAID = `vec3 laid_t(vec3 n){vec3 t=pow(abs(n),vec3(5.));return t/(t.x+t.y+t.z);}
vec3 laid_p(vec3 p){return vec3(abs(p.x),p.y,p.z)*laid+.5;}`;

const SET = { size: 1.02, out: 0.32 }; // an eye against its stalk, and how far it stands out of it
/** The ball of an eye. Which way it looks is for `iris` to say. */
export const ball = (round = 28): THREE.BufferGeometry => new THREE.SphereGeometry(1, round, Math.round(round * 0.7));
const BALL = ball();

/** What an eye is made of, with the pupil that is inherited. */
function eyeball(pupil: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.pupil = { value: pupil };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rest_p;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrest_p=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 rest_p;uniform float pupil;${IRIS}`).replace('#include <map_fragment>', 'diffuseColor.rgb=iris(normalize(rest_p),pupil);');
    drawn(s);
  };
  return m;
}

/** Where the eyes of a body at rest are, and the ring that carries each. */
export function sockets({ eyes, points, rings }: Body): { ring: number; home: THREE.Matrix4 }[] {
  return eyes.map(({ ring, on, size }) => {
    const v = (k: number): THREE.Vector3 => new THREE.Vector3().fromArray(points, ring * 12 + k * 3);
    const middle = v(0).add(v(2)).multiplyScalar(0.5);
    const right = v(0).sub(v(2)).normalize();
    const up = v(1).sub(v(3)).normalize();
    const out = up.clone().cross(right);
    // it looks along its stalk, and a little ahead
    const ahead = out.clone().add(new THREE.Vector3(0, 0, 0.7)).normalize();
    const home = new THREE.Matrix4().lookAt(new THREE.Vector3(), ahead, new THREE.Vector3(0, 1, 0));
    home.scale(new THREE.Vector3().setScalar(size * SET.size)).setPosition(middle.addScaledVector(out, size * SET.out));
    // on a stalk it sways; set in a head, it is held by the head
    const root = [0, 1, 2].map((k) => (points[on * 12 + k]! + points[on * 12 + 6 + k]!) / 2);
    return { ring: middle.distanceTo(new THREE.Vector3().fromArray(root)) < rings[on]!.w * 1.6 + size ? on : ring, home };
  });
}

/** How far above the bottom one who swims has room for all of itself. One that rises and sinks trails its threads. */
export const depth = ({ afloat, rises, size }: Pick<Body, 'afloat' | 'rises' | 'size'>): number => (!afloat ? 0 : rises ? size * 0.7 + 0.6 : Math.max(1.8, size * 0.5));

export class Animal {
  readonly group = new THREE.Group();
  readonly skin: THREE.Mesh;
  readonly body: Body;
  readonly life: Life;
  private pose: Pose;
  private bones: THREE.Skeleton;
  private cloth = { worn: { value: null as THREE.Texture | null }, high: { value: null as THREE.Texture | null }, laid: { value: 1 } };
  /** What its mouth is doing: from shut to wide open, and from a frown to a smile. */
  readonly mouth = { open: { value: 0.05 }, smile: { value: 0.25 } };
  private eyes: { mesh: THREE.Mesh; ring: number; home: THREE.Matrix4 }[] = [];
  private spare = 0;
  private calls = 0;
  private sitting = false;
  private lifted: number[] = [];
  /** Where it looks, if not straight ahead. */
  gaze: THREE.Vector3 | null = null;
  private lids: THREE.Mesh[] = [];
  aim = new THREE.Vector3();
  readonly going = new THREE.Vector3();
  protected last = new THREE.Vector3();
  private rethink = 0;
  private pause = 0;
  private floating: number[] | null = null; // where one who swims sits
  private called = false;
  private since = { at: new THREE.Vector3(), left: PATIENCE * 2, mending: 0 };
  protected random: () => number;
  /** How far from its home it may wander, and how high if it swims. */
  range: { far: number; low: number; high: number };
  home = new THREE.Vector3();

  constructor(readonly creature: Creature, private made: Flesh, private way: Level, private skins: Skins<string>, public wearing: string, protected place: Place, protected everyone: readonly Animal[], private herd: readonly Animal[], spot: Point, facing: number, seed: number) {
    this.random = chance(seed);
    this.body = grow(creature);
    const level = depth(this.body);
    this.range = { far: 7, low: level * 0.9, high: level + RISES };
    this.life = new Life(this.body, [spot[0], spot[1] + level, spot[2]], facing, place.ground);
    this.pose = new Pose(this.body);
    const { rings } = this.body;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(made.position.slice(), 3));
    g.setIndex(new THREE.BufferAttribute(made.index, 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(made.rings, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(made.weights, 4));

    const m = new THREE.MeshStandardMaterial({ roughness: 1 });
    m.onBeforeCompile = (s) => {
      for (const [n, value] of Object.entries(lips(this.body, creature.mouth))) s.uniforms[n] = { value };
      Object.assign(s.uniforms, this.cloth, this.mouth, { bite: { value: creature.mouth.bite }, bumps: { value: this.body.size * 0.035 }, whole: { value: this.body.size } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rest_p,rest_n;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrest_p=position;rest_n=normal;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 rest_p,rest_n;uniform sampler2D worn,high;uniform float laid,bumps,whole,open,smile,bite;float lip;${LAID}
${MOUTHED}
vec4 cloth(sampler2D m,vec3 p,vec3 t){vec3 q=laid_p(p);return texture2D(m,q.zy)*t.x+texture2D(m,q.xz)*t.y+texture2D(m,q.xy)*t.z;}`,
        )
        .replace(
          '#include <map_fragment>',
          `vec3 rest=normalize(rest_n),laid_w=laid_t(rest);
diffuseColor.rgb*=pow(cloth(worn,rest_p,laid_w).rgb,vec3(.86))*1.12;
// paler underneath, as most animals are
diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,vec3(1.,.86,.74),.5),smoothstep(-.25,-.95,rest.y)*.75);
diffuseColor.rgb=mouthed(rest_p,diffuseColor.rgb,open,smile,bite,lip);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `{float h=cloth(high,rest_p,laid_w).r*(1.-min(lip,1.))+lip*.9;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);
normal=normalize(abs(d)*normal-sign(d)*bumps*(dFdx(h)*r1+dFdy(h)*r2));}`,
        );
      drawn(s, PEN);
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
    const eyes = sockets(this.body).map(({ home }) => ({ at: new THREE.Vector3().setFromMatrixPosition(home), wide: home.getMaxScaleOnAxis() }));
    // the skin stays low around an eye, which it would otherwise cover
    const clear = (i: number): number => eyes.reduce((least, e) => Math.min(least, THREE.MathUtils.smoothstep(e.at.distanceTo(spot.fromBufferAttribute(p, i)), e.wide, e.wide * 2.5)), 1);
    const spot = new THREE.Vector3();
    const at = (u: number, v: number): number => form(mirrored(u + 0.5) * 2 - 1, mirrored(v + 0.5) * 2 - 1);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [Math.abs(p.getX(i)) * laid, p.getY(i) * laid, p.getZ(i) * laid];
      const t = [n.getX(i), n.getY(i), n.getZ(i)].map((v) => Math.abs(v) ** 5) as [number, number, number];
      const ring = this.body.rings[follow[i * 4]!]!;
      const raised = ((at(z, y) * t[0] + at(x, z) * t[1] + at(x, y) * t[2]) / (t[0] + t[1] + t[2]) - 0.5) * FOLDS * Math.min(ring.w, ring.h);
      const push = raised > 0 ? raised * clear(i) : raised;
      p.setXYZ(i, p.getX(i) + n.getX(i) * push, p.getY(i) + n.getY(i) * push, p.getZ(i) + n.getZ(i) * push);
    }
    g.computeVertexNormals();
  }

  private look(): void {
    if (!this.body.eyes.length) return;
    const m = eyeball(this.creature.pupil);
    this.place.dressed(m);
    for (const { ring, home } of sockets(this.body)) {
      const mesh = new THREE.Mesh(BALL, m);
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
      this.live();
      this.spare -= STEP;
      this.wander();
    }
    this.call();
    this.show();
  }

  protected live(): void {
    this.life.step();
  }

  /** For a picture: on its feet, or with its many arms open. */
  settle(): void {
    this.life.drive = 0;
    for (let t = 0; t < SETTLING; t += 0.05) this.moment(0.05);
  }

  /** Stand still for so many seconds, breathing, its head high. One who swims stays where it floats, its arms open. */
  sit(dt: number): void {
    if (!this.sitting) {
      this.sitting = true;
      this.body.springs.beat.forEach((v, i, all) => (all[i] = v * BREATH));
      const { rings, neck } = head(this.body);
      this.floating = this.body.afloat ? [...this.life.centre()] : null;
      if (this.body.jets) this.life.drive = 0;
      if (this.body.perched) this.life.tread = 0.4; // its legs hold it, and it still breathes
      this.lifted = this.floating ? [] : [...rings, ...neck.slice(0, Math.ceil(neck.length / 2))];
    }
    this.life.tempo = 0.5;
    this.spare = Math.min(this.spare + dt, 0.1);
    while (this.spare >= STEP) {
      this.life.lift(this.lifted, LIFT * STEP);
      this.life.step();
      this.spare -= STEP;
    }
    if (this.floating) {
      const [x, y, z] = this.life.centre();
      this.life.shift(this.floating[0]! - x!, this.floating[2]! - z!, this.floating[1]! - y!);
    }
    this.last.fromArray(this.life.centre());
    this.show();
  }

  /** Now and then it opens its mouth, as if to call. */
  private call(): void {
    const { time } = this.life;
    if (time > this.calls) this.calls = time + CALL + 3 + 7 * this.random();
    const left = (this.calls - time) / CALL;
    this.mouth.open.value = 0.05 + (left < 1 ? 0.75 * Math.sin(left * Math.PI) ** 2 : 0);
  }

  /** Which way it is going. A step on land throws a body about, so there it is known from its first trial: this body,
   * facing this way, goes that way. */
  private head(now: THREE.Vector3): void {
    if (this.body.rises) {
      this.going.lerp(now, 0.012);
      return;
    }
    const [c, s] = this.life.facing();
    const [x, z] = this.way;
    this.going.set(x * c - z * s, 0, x * s + z * c).normalize();
  }

  /** It moves by its own muscles. Only which way it faces is helped along, so that it goes somewhere
   * and stays on its feet. */
  protected wander(): void {
    const now = new THREE.Vector3().fromArray(this.life.centre());
    this.head(now.clone().sub(this.last).divideScalar(STEP));
    this.last.copy(now);
    this.rethink -= STEP;
    const [first] = this.herd;
    if (first && first !== this) this.aim.copy(first.aim); // a herd goes to one place
    else if (this.rethink < 0 || now.distanceTo(this.aim) < 1) {
      this.choose();
      if (this.body.arms.length) this.pause = PAUSE * (1 + this.random());
    }
    const { afloat } = this.body;
    const wish = steer(this, this.aim, this.herd, this.everyone.filter((a) => !this.herd.includes(a)), this.place.obstacles);
    this.life.tempo = (afloat ? 1 : STROLL) * tempo(this, this.herd);
    if (afloat) this.lean(wish);
    if (this.body.arms.length) {
      // it comes to rest where it wanted to be, and its arms go about their business
      this.pause -= STEP;
      this.life.drive += (Number(this.pause <= 0) - this.life.drive) * GATHERING * STEP;
    }
    let turns = (afloat ? TURNS.water : TURNS.land) * this.life.drive;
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
    if (this.going.length() > 0.02 && this.life.time > 1.5 && !this.body.rises) {
      const angle = Math.min(1, this.going.angleTo(wish)) * turns * STEP;
      const axis = new THREE.Vector3(0, Math.sign(this.going.z * wish.x - this.going.x * wish.z), 0);
      if (axis.lengthSq() > 1e-9) this.life.turnBy(axis.normalize().toArray() as unknown as Point, angle);
    }
    const up = new THREE.Vector3(...this.life.upward());
    if (!afloat && up.y < 0.7) {
      const right = up.clone().cross(new THREE.Vector3(0, 1, 0));
      const much = up.y < 0 ? 1 : right.length();
      if (right.lengthSq() < 0.01 && up.y < 0) right.set(1, 0, 0); // quite upside down, any side will do
      if (right.lengthSq() > 1e-6) this.life.turnBy(right.normalize().toArray() as unknown as Point, 2 * STEP * much);
      if (up.y < 0.3) this.life.raise(0.35);
      if (up.y > 0.1 && up.y < 0.6) this.life.mend(0.06); // it catches itself before it rolls away
    }
  }

  /** A fish points its nose a little up or down, to climb or to dive. A bell leans to where it wants to go, and lets itself
   * sink when that is lower. Neither lies on its side. */
  private lean(wish: THREE.Vector3): void {
    const { life, body } = this;
    const level = new THREE.Vector3(wish.x, 0, wish.z);
    let much = BENDS * Math.min(1, level.length());
    if (body.rises) life.tempo *= wish.y < -0.25 ? RESTS : 1;
    else {
      level.set(this.going.x, 0, this.going.z).negate();
      much = CLIMBS * THREE.MathUtils.clamp(wish.y * 1.6, -1, 1);
      wish.y = 0;
    }
    if (level.lengthSq() < 1e-6) return;
    level.normalize().multiplyScalar(Math.sin(much));
    const to = new THREE.Vector3(...life.upright).lerp(level.setY(Math.cos(much)), SLOWLY).normalize();
    life.upright = [to.x, to.y, to.z];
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
      if (this.gaze) this.turn(mesh.matrix, this.gaze);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }

  /** An eye turned towards a point, as far as it goes, and level. */
  private turn(eye: THREE.Matrix4, to: THREE.Vector3): void {
    const [at, q, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    eye.decompose(at, q, size);
    const out = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const way = to.clone().sub(at).normalize();
    const angle = out.angleTo(way);
    if (angle > ROLLS) way.copy(out.applyAxisAngle(out.clone().cross(way).normalize(), ROLLS));
    eye.lookAt(new THREE.Vector3(), way, new THREE.Vector3(0, 1, 0)).scale(size).setPosition(at);
  }

  /** The lids of its eyes, drawn over them from above and from below: 0 is open and 1 is shut. Both a little is a smile. */
  lid(above: number, below: number): void {
    for (const l of this.lids.splice(0)) l.removeFromParent();
    const m = new THREE.MeshStandardMaterial({ map: this.cloth.worn.value, roughness: 1, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => drawn(s);
    this.place.dressed(m);
    for (const { mesh } of this.eyes)
      for (const [much, flip] of [[above, 1], [below, -1]] as const) {
        // a cap over the eye, whose edge comes down in front
        const g = new THREE.SphereGeometry(1.07, 28, 10, 0, 2 * Math.PI, 0, Math.PI / 2 - (1 - much) * WIDE);
        const l = new THREE.Mesh(g, m);
        l.rotation.x = flip < 0 ? Math.PI : 0;
        l.castShadow = true;
        mesh.add(l);
        this.lids.push(l);
      }
  }

  close(): void {
    this.skin.geometry.dispose();
    this.bones.dispose();
    this.group.removeFromParent();
  }
}
