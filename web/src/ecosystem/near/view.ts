// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island on the screen, from the air down to the grass: one eye that goes from one to the other without a cut.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { type Sitter, portrait } from '../../creatures/portraits';
import { cloth, Setting } from '../../creatures/setting';
import type { Named } from '../../creatures/wardrobe';
import type { Isle } from '../../world/isle';
import { smooth } from '../../world/land';
import type { Role } from '../../world/places';
import type { Image } from '../../world/skins';
import { thin } from '../../world/looks';
import { NUMBERS, type Sight } from '../chronicle';
import { cells, type Country, metres } from '../country';
import type { Animal, Kind } from '../ecosystem';
import { G } from '../genes';
import { type Bodies, lengthOf } from './bodies';
import { cut, type Look, lookOf } from './coats';
import { type Figure, Herd } from './herd';
import { Range } from './range';
import { Grove } from './grove';
import { breadth, type Reef } from '../reefs';
import { GRAZERS, HUNTERS } from './timeline';
import type { Seen, Visit } from './visit';

export const HIGH = 128; // metres from which the whole island is seen
const LOW = 4.6; // and an animal
const UP = new THREE.Vector3(0, 1, 0);
const MARKS = 2000;
const TAP = 6;
const SMALL = 64; // dots across an image that is only looked at for its pattern
const HANDHELD = 600;
const [PREY, PREDATOR] = [new THREE.Color(GRAZERS), new THREE.Color(HUNTERS)];
/** What it lives on, as a colour. */
const colourOf = (diet: number, into: THREE.Color): THREE.Color => into.copy(PREY).lerp(PREDATOR, smooth(0.35, 0.65, diet));

type Flight = { far: number; polar: number; turn: number | null };
/** Someone's island: its land, what it wears, and what its animals know of it if they have lived here before. */
export type Where = { isle: Isle; worn: Readonly<Record<Role, Image>>; country?: Country };
export type Asked = { onPick: (id: number | null, spot: { x: number; y: number } | null) => void; onRise: () => void; onFall: (spot: { x: number; y: number }) => void; onLost: () => void };

const FOOT = 0.07; // what is written covers the foot of the screen, when nothing more does
export type Covered = { right: number; bottom: number };

export class View {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private herd: Herd;
  private grove: Grove;
  /** The reefs that are shown, and the one that is looked at. */
  reefs: readonly Reef[] = [];
  reef: number | null = null;
  private marks: THREE.InstancedMesh;
  private halos: THREE.InstancedMesh; // round each hunter seen from the air: a few among hundreds have to be found at once
  private rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; // round the one followed, and the one it is after or flees
  private aim = new THREE.Vector3(0, 4, 0);
  private flight: Flight | null = null;
  private ratio = Math.min(devicePixelRatio, 2);
  private time = 0;
  private slow = 12;
  private frames = 0;
  private visit: Visit | null = null;
  private before: Map<number, number> | null = null;
  private beforeOf: Sight | null = null;
  followed: number | null = null;

  static async open(stage: HTMLElement, { isle, worn, country }: Where, bodies: Bodies, asked: Asked): Promise<View> {
    const dots = Math.min(screen.width, screen.height) < HANDHELD ? 512 : 1024;
    const setting = await Setting.open({ worn, made: (skins) => new Range(skins, isle, country) }, [], dots);
    return new View(stage, setting, setting.place as Range, bodies, asked);
  }

  private constructor(stage: HTMLElement, private setting: Setting, private range: Range, private bodies: Bodies, asked: Asked) {
    const { scene } = range;
    this.herd = new Herd(scene, (kind) => {
      const { gait, hides, creature, skin } = bodies.made(kind)!;
      setting.know(skin);
      this.wearers.set(kind, skin.id);
      return { gait, hides, worn: setting.skins.colour(skin.id), looks: creature };
    }, (kind) => {
      const id = this.wearers.get(kind)!;
      this.wearers.delete(kind);
      if (![...this.wearers.values()].includes(id)) setting.skins.shed(id);
    });
    this.grove = new Grove(scene, range.ground);
    this.marks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshBasicMaterial(), MARKS);
    this.marks.setColorAt(0, PREY);
    this.marks.frustumCulled = false;
    this.halos = new THREE.InstancedMesh(new THREE.RingGeometry(1.5, 2, 32), new THREE.MeshBasicMaterial({ color: '#f3d9c4', depthTest: false, transparent: true }), MARKS);
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 1;
    this.halos.count = 0;
    const hoop = new THREE.TorusGeometry(1, 0.016, 6, 56).rotateX(Math.PI / 2).scale(1, 0.3, 1);
    this.rings = [0.9, 0.9].map((opacity) => new THREE.Mesh(hoop, new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false })));
    for (const r of this.rings) r.visible = false;
    scene.add(this.marks, this.halos, ...this.rings);

    this.camera = setting.eye(48);
    const canvas = setting.renderer.domElement;
    stage.append(canvas);
    const c = (this.controls = new OrbitControls(this.camera, canvas));
    Object.assign(c, { enableDamping: true, enablePan: false, minDistance: 1.4, maxDistance: 230, minPolarAngle: 0.15, maxPolarAngle: 1.5, zoomSpeed: 1.4 });
    c.target.copy(this.aim);
    c.addEventListener('start', () => (this.flight = null));
    let was = HIGH;
    c.addEventListener('change', () => {
      if (this.flight) return void (was = this.far);
      // whoever goes on drawing nearer comes down, and whoever goes on rising leaves
      if (!this.visit && this.far < 45 && this.far < was) asked.onFall(this.cell(c.target.x, c.target.z));
      if (this.visit && this.far > 55 && this.far > was) asked.onRise();
      was = this.far;
    });
    let down: [number, number] = [0, 0];
    canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < TAP) asked.onPick(this.under(e.clientX, e.clientY), this.spot(e.clientX, e.clientY));
    });
    canvas.addEventListener('webglcontextlost', () => asked.onLost());
    addEventListener('resize', this.resize);
    this.resize();
    this.camera.position.setFromSphericalCoords(this.high, 0.75, 0.35).add(this.aim);
  }

  get country(): Country {
    return this.range.country;
  }
  private get high(): number {
    return this.camera.aspect < 0.8 ? HIGH * 1.35 : HIGH;
  }
  get far(): number {
    return this.camera.position.distanceTo(this.controls.target);
  }
  private wearers = new Map<number, string>(); // the skin of each kind that is drawn
  /** The body an animal has for now, by its kind: that of the kind it comes from while its own is being bred. */
  private wears(a: Animal, kinds: ReadonlyMap<number, Kind>): number | null {
    return this.bodies.wear(a.kind, kinds);
  }
  /** How far an animal goes in one beat. */
  stride = (a: Animal, kinds: ReadonlyMap<number, Kind>): number => {
    const kind = this.wears(a, kinds);
    if (!kind) return 1;
    const { gait } = this.bodies.made(kind)!;
    return (gait.stride * lengthOf(a.mass, 1)) / gait.body.size;
  };
  /** The graphics card gets ready for an image, while the page goes on. */
  ready = (skin: Named): Promise<void> => this.setting.skins.prepare([cloth(skin)]);
  /** How some images look on a body. They are made from the same photos. */
  looks = (skins: readonly Named[], grain: number): Look[] => this.setting.skins.small(skins.map(cloth), SMALL).map((p) => lookOf(p, grain));
  /** Where people land, as a cell. */
  get landing(): { x: number; y: number } {
    return this.cell(this.range.home.x, this.range.home.z);
  }
  portrait(sitter: Sitter): Promise<string | null> {
    this.setting.know(sitter.skin);
    const signs = [this.marks, this.halos, ...this.rings].filter((o) => o.visible); // they are of the map, not of the island
    for (const o of signs) o.visible = false;
    const taken = portrait(this.setting, sitter); // it is drawn at once, and only then turned into a file
    for (const o of signs) o.visible = true;
    this.resize();
    return taken;
  }
  sow(thicket: ArrayLike<number>): void {
    this.range.sow(thicket);
  }

  /** Where on the screen the one that is followed is, or the reef that is looked at, if it is in sight. */
  whereabouts(): { x: number; y: number } | null {
    const p = new THREE.Vector3();
    const s = this.followed === null ? undefined : this.visit?.seen.get(this.followed);
    const reef = this.reefs.find((r) => r.id === this.reef);
    if (s) this.placed(s, p);
    else if (reef && this.visit) p.set(metres(reef.x), 0, metres(reef.y)).setY(this.range.ground(metres(reef.x), metres(reef.y)) + 0.5);
    else return null;
    p.project(this.camera);
    return p.z < 1 ? { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight } : null;
  }

  /** The animal seen nearest to a place of the screen. */
  private under(x: number, y: number): number | null {
    let [best, least]: [number | null, number] = [null, 1];
    const p = new THREE.Vector3();
    for (const [id, s] of this.visit?.seen ?? []) {
      if (s.fallen >= 0) continue;
      this.placed(s, p);
      const far = p.distanceTo(this.camera.position);
      const long = lengthOf(s.animal.mass, s.grown);
      p.y += long * 0.3;
      p.project(this.camera);
      if (p.z > 1) continue;
      const wide = (long * 0.6 * innerHeight) / (far * 2 * Math.tan((this.camera.fov * Math.PI) / 360));
      const d = Math.hypot(((p.x + 1) / 2) * innerWidth - x, ((1 - p.y) / 2) * innerHeight - y) / Math.max(wide, 24);
      if (d < least) [best, least] = [id, d];
    }
    return best;
  }

  /** The reef that covers a place. */
  reefAt = (x: number, y: number): Reef | undefined => this.reefs.find((r) => Math.hypot(r.x - x, r.y - y) < breadth(r.most) + 0.6);

  /** The ground under a place of the screen, in cells. */
  private spot(x: number, y: number): { x: number; y: number } | null {
    const from = this.camera.position;
    const way = new THREE.Vector3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(this.camera).sub(from).normalize();
    for (let d = 0.5; d < 400; d += Math.max(0.2, d * 0.004)) {
      const [px, pz] = [from.x + way.x * d, from.z + way.z * d];
      if (from.y + way.y * d < this.range.ground(px, pz)) return this.range.dry(px, pz) ? { x: cells(px), y: cells(pz) } : null;
    }
    return null;
  }

  /** The place that is looked at. */
  middle = (): { x: number; y: number } => this.cell(this.controls.target.x, this.controls.target.z);
  /** A place of the ground, as a cell. */
  cell = (x: number, z: number): { x: number; y: number } => ({ x: cells(x), y: cells(z) });

  private placed(s: { x: number; y: number }, into: THREE.Vector3): THREE.Vector3 {
    const [x, z] = [metres(s.x), metres(s.y)];
    return into.set(x, this.range.ground(x, z), z);
  }

  // ---- from the air

  /** Everyone between two sights. */
  above(a: Sight, b: Sight, part: number): void {
    if (this.visit) {
      this.visit = null;
      this.herd.draw([], this.camera.position);
      for (const r of this.rings) r.visible = false;
    }
    if (this.beforeOf !== b) {
      this.beforeOf = b;
      this.before = new Map();
      for (let k = 0; k < b.all.length; k += NUMBERS) this.before.set(b.all[k]!, k);
      this.range.grown((into) => this.cellsOf((k, i) => (into[k] = a.plant[i]!)));
    }
    this.reefs = a.reefs;
    let n = (this.halos.count = 0);
    for (let k = 0; k < a.all.length && n < MARKS; k += NUMBERS) {
      const next = this.before!.get(a.all[k]!);
      if (next === undefined && part > 0.5) continue;
      const [x, y] = [a.all[k + 1]!, a.all[k + 2]!];
      const [nx, ny] = next === undefined ? [x, y] : [b.all[next + 1]!, b.all[next + 2]!];
      this.mark(n++, x + (nx - x) * part, y + (ny - y) * part, a.all[k + 3]!, 0.6);
    }
    this.marked(n);
  }

  private cellsOf(f: (k: number, i: number) => void): void {
    const { land } = this.country;
    for (let k = 0, i = 0; k < land.length; k++) if (land[k]) f(k, i++);
  }

  private static m = new THREE.Matrix4();
  private static p = new THREE.Vector3();
  private static q = new THREE.Quaternion();
  private static s = new THREE.Vector3();
  private static c = new THREE.Color();
  private mark(n: number, x: number, y: number, diet: number, high: number): void {
    const { m, p, q, s, c } = View;
    this.placed({ x, y }, p);
    const far = p.distanceTo(this.camera.position);
    // from near, the animal itself says what it is
    const hunts = diet > 0.5;
    const size = Math.min(1, far * 0.0055) * smooth(12, 26, far) * (hunts ? 1.6 : 0.8);
    p.y += high + size;
    const halo = size * smooth(45, 80, far) * (1 + 0.12 * Math.sin(this.time * 3));
    if (hunts && halo > 0) this.halos.setMatrixAt(this.halos.count++, m.compose(p, this.camera.quaternion, s.setScalar(halo)));
    this.marks.setMatrixAt(n, m.compose(p, q.identity(), s.setScalar(size)));
    this.marks.setColorAt(n, colourOf(diet, c));
  }
  private marked(n: number): void {
    this.halos.instanceMatrix.needsUpdate = true;
    this.marks.count = n;
    this.marks.instanceMatrix.needsUpdate = this.marks.instanceColor!.needsUpdate = true;
  }

  // ---- among them

  below(visit: Visit): void {
    this.visit = visit;
    this.beforeOf = null;
    const { plant } = visit.island.ground;
    this.reefs = visit.island.reefs.all;
    this.range.grown((into) => this.cellsOf((k) => (into[k] = plant[k]! * 255)));
    let n = (this.halos.count = 0);
    for (const s of visit.seen.values()) if (n < MARKS && s.fallen < 0) this.mark(n++, s.x, s.y, s.animal.genes[G.diet]!, 1.4 * lengthOf(s.animal.mass, 1));
    this.marked(n);
    this.herd.draw(this.figures(visit), this.camera.position);
    const s = this.followed === null ? undefined : visit.seen.get(this.followed);
    [s, s && this.other(s)].forEach((one, k) => {
      const ring = this.rings[k]!;
      ring.visible = !!one && one.fallen < 0;
      if (!one) return;
      this.placed(one, ring.position).y += 0.05;
      ring.scale.setScalar(lengthOf(one.animal.mass, one.grown) * 0.62);
      ring.quaternion.setFromUnitVectors(UP, this.upright(one.x, one.y, 1));
      colourOf(one.animal.genes[G.diet]!, ring.material.color);
    });
  }

  /** The one it chases or flees, if it is near. */
  private other(s: Seen): Seen | undefined {
    const o = s.mood === 'hunt' || s.mood === 'flee' ? this.visit?.seen.get(s.about) : undefined;
    return o && Math.hypot(o.x - s.x, o.y - s.y) < 8 ? o : undefined;
  }

  private upright(x: number, y: number, much: number): THREE.Vector3 {
    const [px, pz] = [metres(x), metres(y)];
    const e = 0.4;
    const h = this.range.ground;
    return new THREE.Vector3((h(px - e, pz) - h(px + e, pz)) * much, 2 * e, (h(px, pz - e) - h(px, pz + e)) * much).normalize();
  }

  private *figures(visit: Visit): Generator<Figure & { kind: number }> {
    for (const s of visit.seen.values()) {
      const kind = this.wears(s.animal, visit.kinds);
      if (kind) yield { kind, ...this.figure(s, this.bodies.made(kind)!.look) };
    }
  }

  private figure(s: Seen, worn: Look): Figure {
    const { genes, mass } = s.animal;
    const long = lengthOf(mass, s.grown) * (1 - 0.55 * s.gone); // what is eaten of it is seen to go
    const at = this.placed(s, new THREE.Vector3());
    const up = this.upright(s.x, s.y, 0.8);
    const right = new THREE.Vector3().crossVectors(up, new THREE.Vector3(s.hx, 0, s.hy)).normalize();
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, new THREE.Vector3().crossVectors(right, up)));
    at.y += s.up * long;
    if (s.fallen >= 0) {
      // it falls on its side, and the ground takes it back
      const down = smooth(0, 3, s.fallen);
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 1.5 * down));
      at.y += long * (0.12 * down - 0.4 * s.sunk);
    }
    const { shade, ...pattern } = cut(genes, worn);
    return { at, turn, long, phase: s.phase, effort: s.effort, bow: s.bow, coat: new THREE.Color(...shade), ...pattern };
  }

  // ---- the eye

  /** Go and see something, or the whole island. */
  fly(to: { x: number; y: number } | null, far?: number): void {
    if (to) {
      this.placed(to, this.aim);
      this.flight = { far: far ?? LOW, polar: 1.18, turn: this.clear(this.aim, far ?? LOW) };
    } else {
      this.aim.set(0, 4, 0);
      this.followed = null;
      this.flight = { far: this.high, polar: 0.75, turn: null };
    }
  }

  /** From which side there is least in the way. */
  private clear(at: THREE.Vector3, far: number): number {
    const now = this.controls.getAzimuthalAngle();
    let [best, least] = [now, Infinity];
    for (let k = 0; k < 16; k++) {
      const a = now + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
      const hidden = this.hidden(at, new THREE.Vector3().setFromSphericalCoords(far, 1.18, a).add(at)) + k * 0.04;
      if (hidden < least) [best, least] = [a, hidden];
    }
    return best;
  }
  private hidden(at: THREE.Vector3, eye: THREE.Vector3): number {
    let n = 0;
    for (let t = 0.15; t <= 1.3; t += 0.1) {
      const p = at.clone().lerp(eye, t);
      if (p.y < this.range.ground(p.x, p.z) + 0.5) n++;
      for (const o of this.range.obstacles) if (Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.5 && p.y < at.y + 6) n++;
    }
    return n;
  }

  private follow(dt: number): void {
    const s = this.followed === null ? undefined : this.visit?.seen.get(this.followed);
    if (s) {
      this.placed(s, this.aim).y += lengthOf(s.animal.mass, 1) * 0.3;
      // the one it chases, or flees, belongs in the picture too
      const other = this.other(s);
      if (other) this.aim.lerp(this.placed(other, new THREE.Vector3()), 0.35);
    }
    const { camera, controls } = this;
    const step = this.aim.clone().sub(controls.target).multiplyScalar(1 - Math.exp(-dt * (this.flight ? 2.6 : 3.4)));
    controls.target.add(step);
    camera.position.add(step);
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if (this.flight) {
      const { far, polar, turn } = this.flight;
      const share = 1 - Math.exp(-dt * 2);
      from.radius *= (far / from.radius) ** share;
      from.phi += (polar - from.phi) * share;
      if (turn !== null) from.theta += Math.atan2(Math.sin(turn - from.theta), Math.cos(turn - from.theta)) * share;
      if (Math.abs(from.radius / far - 1) < 0.01) this.flight = null;
    } else if (this.visit && this.behind()) from.phi = Math.max(0.5, from.phi - dt * 0.5); // it looks over what is in the way
    camera.position.setFromSpherical(from).add(controls.target);
  }

  private behind(): boolean {
    for (let t = 0.2; t < 1; t += 0.1) {
      const p = this.controls.target.clone().lerp(this.camera.position, t);
      if (p.y < this.range.ground(p.x, p.z) + 0.15) return true;
    }
    return false;
  }

  private shift = { x: 0, y: FOOT }; // shares of the screen
  /** So many more pixels are covered at the right than at the left, and at the bottom than at the top: the middle of the picture
   * moves to the middle of the rest. */
  covered: Covered = { right: 0, bottom: 0 };
  private resize = (): void => {
    this.setting.resize(innerWidth, innerHeight, this.ratio);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.fov = this.camera.aspect < 0.8 ? 66 : 48;
    this.centre();
  };
  private centre(): void {
    this.camera.setViewOffset(innerWidth, innerHeight, Math.round(innerWidth * this.shift.x), Math.round(innerHeight * this.shift.y), innerWidth, innerHeight);
    this.camera.updateProjectionMatrix();
  }

  /** One image, so many seconds after the last. */
  moment(dt: number): void {
    this.time += dt;
    this.follow(dt);
    const [x, y] = [this.covered.right / 2 / innerWidth - this.shift.x, (this.covered.bottom ? this.covered.bottom / 2 / innerHeight : FOOT) - this.shift.y];
    if (Math.abs(x) + Math.abs(y) > 0.0005) {
      const share = Math.min(1, dt * 5);
      this.shift = { x: this.shift.x + x * share, y: this.shift.y + y * share };
      this.centre();
    }
    this.controls.update(dt);
    const { position } = this.camera;
    position.y = Math.max(position.y, this.range.ground(position.x, position.z) + 0.35, 0.5);
    this.camera.lookAt(this.controls.target);
    thin(1 - 0.5 * smooth(30, 110, this.far));
    this.range.shade(this.far);
    this.grove.show(this.reefs, this.camera.position);
    this.range.moment(this.time, this.controls.target);
    this.setting.draw(this.camera);
    // a slower machine draws fewer dots rather than fewer moments
    this.slow = this.slow * 0.96 + Math.min(dt * 1000, 100) * 0.04;
    if (++this.frames % 90 === 0 && this.slow > 22 && this.ratio > 0.75) {
      this.ratio = Math.max(0.75, this.ratio * 0.82);
      this.resize();
    }
  }

  close(): void {
    removeEventListener('resize', this.resize);
    this.controls.dispose();
    this.grove.close();
    this.setting.close();
  }
}
