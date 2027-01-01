// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The garden of the seabed: a reef in the middle, which the swimmers go round, and taller things in a wide ring about them. Or some
// young of one of them by themselves, side by side.
import * as THREE from 'three';
import type { Menagerie, Still } from '../creatures/menagerie';
import { Hands } from '../creatures/hands';
import BodyWorker from './body.worker?worker';
import { KINDS, type Kind } from './first';
import type { Rooted } from './genome';
import { bodyOf } from './grow';
import { Stand, water } from './stand';
import { type Flesh, SIZES } from './tissue';

/** One to show. Two with the same name are the same. */
export type Planted = { name: string; genes: Rooted };
export type Bed = { garden: Record<Kind, Planted>; /** The young to choose from, after their parent. */ litter: Planted[] | null; open: Kind | null };
type Spot = { x: number; z: number; turn: number; size: number };
type Standing = { kind: Kind | null; name: string; stand: Stand; top: THREE.Vector3; still: Still };

const SIZE = 1.8; // next to the animals, which are larger than life
const TALLEST = 3.4; // metres, among the young: water would hide taller ones
const HELD = 600; // the narrow side of a screen held in the hand, which draws one of each
const FINGER = 9; // dots around a touch that count too
/** What stands where, in metres from the middle. */
const PLAN: [Kind, x: number, z: number, turn: number, size: number][] = [
  ['staghorn', 0.9, -1.2, 0, 1.05], ['brain', -1.9, 0.9, 0, 0.85], ['starry', 1.9, 1.3, 1, 0.9], ['table', -1.7, -2.1, 0.5, 0.85], ['anemone', 0.1, 2.2, 0, 1], ['anemone', -0.9, 3, 2, 0.6], ['plume', 3.2, -0.3, 0, 0.85],
  ['plume', 3.5, 0.5, 2, 0.6], ['pinwheel', -3.5, -0.3, 0, 0.75], ['lacework', 0, 0.3, 0, 0.7],
  ['kelp', -6.5, -9.5, 0, 1], ['kelp', -3.4, -11.6, 2, 0.9], ['kelp', 9.6, -8, 4, 0.9], ['fan', 5.4, -9, 0.35, 1.1], ['fan', -10.6, -3, 1.2, 0.9], ['pipes', 10.6, 1.4, 0, 1], ['glass', 1, -10, 0, 1.1],
  ['grapes', 7.6, 7.8, 0, 0.9], ['lacework', 4.2, 10.6, 2, 0.8], ['staghorn', -8.6, 7.4, 2, 0.8], ['grass', -10.4, 3.8, 0, 1.1], ['grass', -11.8, 1.2, 1, 1.1], ['grass', 11.8, -2.6, 2, 1.1], ['grass', 10, 5.2, 3, 0.9], ['grapes', -5.8, 9.6, 2, 0.7],
];
/** One that swimmers go round rather than through. */
const hard = ({ habit, genes }: Rooted): boolean => habit === 'mound' || habit === 'vase' || habit === 'glass' || (habit === 'branch' && genes.soft < 0.5);

let hands: Hands<Rooted, Flesh> | undefined;
const grown = (k: Rooted, first: boolean): Promise<Flesh> => (hands ??= new Hands(() => new BodyWorker(), bodyOf, 2)).ask(k, first);

function shaped({ parts, index }: Flesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(SIZES) as [keyof typeof SIZES, number][]) g.setAttribute(name, new THREE.BufferAttribute(parts[name], size));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  g.boundingSphere!.radius *= 1.4; // as far as the swell takes it
  return g;
}

export class Garden {
  private beds = new Map<number, Standing>();
  private young: Standing[] = [];
  private bodies = new Map<string, Promise<THREE.BufferGeometry>>();
  private touched = new Map<Kind, Standing>(); // of several alike, the one that was touched last
  private bed: Bed | null = null;
  private closed = false;
  private plan = Math.min(screen.width, screen.height) < HELD ? KINDS.map((k) => PLAN.find(([kind]) => kind === k)!) : PLAN;

  constructor(private stage: Menagerie) {
    water.swell.value = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
  }

  /** Comes back once what is to be looked at is there. The others grow meanwhile. */
  async show(bed: Bed): Promise<void> {
    const { garden, litter, open } = bed;
    this.bed = bed;
    const names = litter?.map((k) => k.name).join();
    if (names !== this.young.map((s) => s.name).join()) this.clear();
    for (const s of this.beds.values()) s.stand.mesh.visible = !litter;
    if (litter) {
      if (this.young.length) return;
      const bodies = await Promise.all(litter.map((k) => this.body(k, true)));
      if (this.bed !== bed || this.closed) return;
      this.line(litter, bodies);
      return;
    }
    const some = this.plan.map(async ([kind, x, z, turn, size], i) => {
      const k = garden[kind];
      if (this.beds.get(i)?.name === k.name) return;
      const body = await this.body(k, kind === open);
      if (this.closed || this.bed?.garden[kind].name !== k.name || this.beds.get(i)?.name === k.name) return;
      const old = this.beds.get(i);
      const now = this.stand(kind, k, body, { x, z, turn, size }, old ? 0 : Math.hypot(x, z) * 0.12);
      now.stand.mesh.visible = !this.bed.litter;
      if (old) this.fell(old);
      this.beds.set(i, now);
      if (old && this.touched.get(kind) === old) this.touched.set(kind, now);
      this.know();
    });
    await Promise.all(some.filter((_, i) => this.plan[i]![0] === open));
  }

  /** What is looked at now, unless it is the whole place. */
  get still(): Still | null {
    if (!this.bed) return null;
    const { litter, open } = this.bed;
    if (litter) return this.young[0]?.still ?? null;
    return open && ((this.touched.get(open) ?? [...this.beds.values()].find((s) => s.kind === open))?.still ?? null);
  }

  private body(k: Planted, first: boolean): Promise<THREE.BufferGeometry> {
    let b = this.bodies.get(k.name);
    if (!b) this.bodies.set(k.name, (b = grown(k.genes, first).then(shaped)));
    return b;
  }

  private stand(kind: Kind | null, { name, genes }: Planted, body: THREE.BufferGeometry, { x, z, turn, size }: Spot, late: number, still?: Still): Standing {
    const stand = new Stand(genes, body, late);
    const { place } = this.stage;
    const scale = size * SIZE;
    const { mesh } = stand;
    mesh.position.set(x, place.ground(x, z), z).add(place.home);
    mesh.rotation.y = turn;
    mesh.scale.setScalar(scale);
    place.scene.add(mesh);
    const { min, max } = body.boundingBox!;
    const tall = max.y * scale;
    const wide = Math.max(max.x, -min.x, max.z, -min.z) * scale;
    const top = mesh.position.clone().setY(mesh.position.y + tall);
    return { kind, name, stand, top, still: still ?? { at: top.clone().setY(mesh.position.y + tall * 0.5), near: Math.max(2.8, this.far(wide * 2.3, tall * 1.5) + wide * 0.4) } };
  }

  /** From how far something so wide and so tall can be seen whole. */
  private far(wide: number, tall: number): number {
    const { fov, aspect } = this.stage.camera;
    return Math.max(wide / aspect, tall) / (2 * Math.tan((fov * Math.PI) / 360));
  }

  /** A parent and its young across the view, in two rows where it is narrow. */
  private line(family: Planted[], bodies: THREE.BufferGeometry[]): void {
    const { camera, controls, place } = this.stage;
    controls.autoRotate = false;
    const most = (of: (b: THREE.Box3) => number): number => SIZE * Math.max(...bodies.map((b) => of(b.boundingBox!)));
    const size = Math.min(1, TALLEST / most((b) => b.max.y));
    const [tall, wide] = [size * most((b) => b.max.y), size * most((b) => Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z))];
    const gap = Math.max(wide * 1.95, tall * 0.4);
    const narrow = camera.aspect < 1;
    const near = this.far(gap * (narrow ? 2.3 : 4.3), tall * (narrow ? 2.6 : 1.8)) + wide;
    const still: Still = { at: new THREE.Vector3(0, tall * 0.45, 0).add(place.home), near: Math.min(near, controls.maxDistance) };
    const way = camera.position.clone().sub(controls.target).setY(0).normalize(); // towards whoever looks
    if (narrow) camera.position.copy(way).setY(0.75).setLength(still.near).add(still.at); // or those behind would be hidden
    this.young = family.map((k, i) => {
      const [across, back] = narrow ? [(i % 2) - 0.5, i < 2 ? 0.5 : -0.7] : [i - 1.5, 0];
      const [x, z] = [way.z * across + way.x * back, -way.x * across + way.z * back].map((v) => v * gap) as [number, number];
      return this.stand(null, k, bodies[i]!, { x, z, turn: 0.3, size }, i * 0.3, still);
    });
  }

  /** Swimmers go round the hard ones. */
  private know(): void {
    const { obstacles, home } = this.stage.place;
    obstacles.length = 0;
    for (const { stand: s, top } of this.beds.values()) {
      if (!hard(s.genes)) continue;
      const { max } = s.mesh.geometry.boundingBox!;
      obstacles.push({ x: top.x, z: top.z, r: Math.max(max.x, max.z) * s.mesh.scale.x * 0.8, top: top.y - home.y });
    }
  }

  /** What is seen at a place of the screen: a kind of the garden, or which of the young. */
  under(x: number, y: number): Kind | number | null {
    const ray = new THREE.Raycaster();
    const all = this.bed?.litter ? this.young : [...this.beds.values()];
    let [best, least] = [null as Standing | null, Infinity];
    for (const [dx, dy] of [[0, 0], [FINGER, 0], [-FINGER, 0], [0, FINGER], [0, -FINGER]] as const) {
      ray.setFromCamera(new THREE.Vector2(((x + dx - innerWidth / 2) / innerWidth) * 2, (-(y + dy - innerHeight / 2) / innerHeight) * 2), this.stage.camera);
      for (const s of all) {
        const [hit] = ray.intersectObject(s.stand.mesh);
        if (hit && hit.distance < least) [best, least] = [s, hit.distance];
      }
      if (best) break;
    }
    if (!best) return null;
    if (!best.kind) return this.young.indexOf(best);
    this.touched.set(best.kind, best);
    return best.kind;
  }

  moment(dt: number): void {
    water.clock.value += dt;
    const { animals } = this.stage;
    for (const { stand, top } of [...this.beds.values(), ...this.young]) stand.moment(dt, stand.genes.habit === 'crown' ? Math.min(Infinity, ...animals.map((a) => a.at.distanceTo(top))) : Infinity);
  }

  /** Takes one away, and its body with it if nothing else has the same. */
  private fell(s: Standing): void {
    s.stand.close();
    const used = [...Object.values(this.bed?.garden ?? {}), ...(this.bed?.litter ?? [])].some((k) => k.name === s.name);
    if (used) return;
    s.stand.mesh.geometry.dispose();
    this.bodies.delete(s.name);
  }

  private clear(): void {
    for (const s of this.young.splice(0)) this.fell(s);
  }

  close(): void {
    this.closed = true;
    this.clear();
    for (const s of this.beds.values()) s.stand.close();
    this.beds.clear();
    for (const b of this.bodies.values()) void b.then((g) => g.dispose());
    this.stage.place.obstacles.length = 0;
  }
}
