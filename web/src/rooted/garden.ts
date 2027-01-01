// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A garden of what stays in one place, on the seabed or on land, whatever grows there: a wide ring about the middle, where animals go
// to and fro. Or some young of one of them by themselves, side by side.
import * as THREE from 'three';
import type { Menagerie, Still } from '../creatures/menagerie';
import { abreast } from './abreast';
import type { Grown } from './patches';
import { type Stand, water } from './stand';
import { type Flesh, SIZES } from './tissue';

/** One to show. Two with the same name are the same. */
export type Planted = { name: string; genes: Grown };
/** `litter`: the young to choose from, after their parent, and before the other parent if there are two. */
export type Bed = { garden: Record<string, Planted>; litter: Planted[] | null; open: string | null };
/** What tells one garden from another. */
export interface Soil<K extends Grown = Grown> {
  /** What stands where, in metres from the middle. */
  plan: readonly [kind: string, x: number, z: number, turn: number, size: number][];
  /** Next to the animals, which are larger than life. */
  size: number;
  /** In metres, among the young. */
  tallest: number;
  /** How strong the water or the wind is, for whoever wants little movement and for others. */
  swell: [calm: number, usual: number];
  grown(k: K, first: boolean): Promise<Flesh>;
  stand(k: K, body: THREE.BufferGeometry, late: number): Stand<Grown>;
  /** How far around it animals have to go, as its genes count, or 0 if they go through it. */
  hard(k: K, box: THREE.Box3): number;
}
type Spot = { x: number; z: number; turn: number; size: number };
type Standing = { kind: string | null; name: string; stand: Stand<Grown>; top: THREE.Vector3; still: Still };

const HELD = 600; // the narrow side of a screen held in the hand, which draws one of each
const FINGER = 9; // dots around a touch that count too

/** What is drawn of a body. */
export function shaped({ parts, index }: Flesh): THREE.BufferGeometry {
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
  private touched = new Map<string, Standing>(); // of several alike, the one that was touched last
  private bed: Bed | null = null;
  private closed = false;
  private plan: Soil['plan'];

  constructor(private stage: Menagerie, private soil: Soil) {
    const { plan, swell } = soil;
    this.plan = Math.min(screen.width, screen.height) < HELD ? plan.filter(([kind], i) => plan.findIndex(([k]) => k === kind) === i) : plan;
    water.swell.value = swell[matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1];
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
      const k = garden[kind]!;
      if (this.beds.get(i)?.name === k.name) return;
      const body = await this.body(k, kind === open);
      if (this.closed || this.bed?.garden[kind]!.name !== k.name || this.beds.get(i)?.name === k.name) return;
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
    return open === null ? null : ((this.touched.get(open) ?? [...this.beds.values()].find((s) => s.kind === open))?.still ?? null);
  }

  private body(k: Planted, first: boolean): Promise<THREE.BufferGeometry> {
    let b = this.bodies.get(k.name);
    if (!b) this.bodies.set(k.name, (b = this.soil.grown(k.genes, first).then(shaped)));
    return b;
  }

  private stand(kind: string | null, { name, genes }: Planted, body: THREE.BufferGeometry, { x, z, turn, size }: Spot, late: number, still?: Still): Standing {
    const stand = this.soil.stand(genes, body, late);
    const { place } = this.stage;
    const scale = size * this.soil.size;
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
    const own = this.soil.size;
    const size = Math.min(1, this.soil.tallest / (own * Math.max(...bodies.map((b) => b.boundingBox!.max.y))));
    const narrow = camera.aspect < 1;
    const { spots, across, deep, tall } = abreast(bodies.map((b) => b.boundingBox!), size * own, narrow);
    const near = this.far(across * (narrow ? 1.2 : 1.1), narrow ? 1.5 * (0.8 * tall + 0.6 * deep) : 1.7 * tall) + deep / 2;
    const still: Still = { at: new THREE.Vector3(0, tall * 0.45, 0).add(place.home), near: Math.min(near, controls.maxDistance) };
    const way = camera.position.clone().sub(controls.target).setY(0).normalize(); // towards whoever looks
    if (narrow) camera.position.copy(way).setY(0.75).setLength(still.near).add(still.at); // or those behind would be hidden
    this.young = family.map((k, i) => {
      const [right, front] = spots[i]!;
      return this.stand(null, k, bodies[i]!, { x: way.z * right + way.x * front, z: -way.x * right + way.z * front, turn: Math.atan2(way.x, way.z) + 0.3, size }, i * 0.3, still);
    });
  }

  /** Animals go round the hard ones. */
  private know(): void {
    const { obstacles, home } = this.stage.place;
    obstacles.length = 0;
    for (const { stand: s, top } of this.beds.values()) {
      const wide = this.soil.hard(s.genes, s.mesh.geometry.boundingBox!);
      if (wide) obstacles.push({ x: top.x, z: top.z, r: wide * s.mesh.scale.x, top: top.y - home.y });
    }
  }

  /** What is seen at a place of the screen: a kind of the garden, or which of the young. */
  under(x: number, y: number): string | number | null {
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
    for (const { stand, top } of [...this.beds.values(), ...this.young]) stand.moment(dt, stand.shuts ? Math.min(Infinity, ...animals.map((a) => a.at.distanceTo(top))) : Infinity);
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
