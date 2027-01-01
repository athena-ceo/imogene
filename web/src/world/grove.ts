// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The plants that someone bred in their meadow, on their island: a few of each, among what grows there already.
import * as THREE from 'three';
import { dry } from '../flora/dress';
import { KINDS } from '../flora/first';
import type { Plant } from '../flora/genome';
import { girth, grownPlant } from '../flora/hand';
import { type Planted, shaped } from '../rooted/garden';
import { Stand, water } from '../rooted/stand';
import type { Island } from './island';
import { type Obstacle, type Spot, chance, settle } from './land';
import { hazy } from './looks';

const SIZE = 1.5; // next to the trees of the island, which are higher than life
const PLAIN = 8; // times fewer triangles, more or less: many are seen at once, and from far
const [FEW, MANY] = [1, 3]; // of each kind: on a screen held in the hand, and elsewhere
type Here = Spot & { turn: number; size: number };

export class Grove {
  private standing = new Map<string, { name: string; stands: Stand<Plant>[]; around: Obstacle[] }>();
  private places = new Map<string, Here[]>();
  private wanted: readonly Planted[] = [];
  private closed = false;
  private last = 0;

  /** Every kind has its places, whether it is there or not, so that none moves when another comes. */
  constructor(private island: Island, private calm: boolean) {
    const { land, nature, taken } = island;
    const many = Math.min(screen.width, screen.height) < 600 ? FEW : MANY;
    const { landing, meadow, grove } = land.plan.sites;
    const all = [...taken, ...island.obstacles];
    KINDS.forEach((kind, i) => {
      const random = chance(nature.seed * 31 + i * 7 + 5);
      const near = [meadow, landing, grove][i % 3]!;
      const spots = settle(land, { many, low: 0.9, high: 24, steep: 0.5, apart: 1.9, near: { x: near.x, z: near.z, r: 26 } }, random, all);
      this.places.set(kind, spots.map((s) => ({ ...s, turn: random() * 6.28, size: SIZE * (0.8 + 0.35 * random()) })));
    });
  }

  /** Have these there and no others, each under the name of its kind and its births. */
  async show(plants: readonly Planted[]): Promise<void> {
    this.wanted = plants;
    const kindOf = (p: Planted): string => p.name.split(' ')[0]!;
    for (const kind of [...this.standing.keys()]) if (!plants.some((p) => kindOf(p) === kind)) this.fell(kind);
    await Promise.all(plants.map(async (p) => {
      const kind = kindOf(p);
      const plant = p.genes as Plant;
      if (this.standing.get(kind)?.name === p.name) return;
      const body = shaped(await grownPlant(plant, false, PLAIN));
      if (this.closed || !this.wanted.includes(p)) return body.dispose();
      this.fell(kind);
      const { land, scene, obstacles } = this.island;
      const around: Obstacle[] = [];
      const stands = (this.places.get(kind) ?? []).map(({ x, z, turn, size }, i) => {
        const stand = new Stand(plant, body, dry(plant), i * 0.4);
        const { mesh } = stand;
        hazy(mesh.material as THREE.Material);
        mesh.position.set(x, land.height(x, z), z);
        mesh.rotation.y = turn;
        mesh.scale.setScalar(size);
        mesh.userData.kind = kind;
        scene.add(mesh);
        const r = girth(plant) * size;
        if (r) around.push({ x, z, r });
        return stand;
      });
      obstacles.push(...around);
      this.standing.set(kind, { name: p.name, stands, around });
    }));
  }

  /** All that is there, each knowing its kind. */
  get meshes(): THREE.Mesh[] {
    return [...this.standing.values()].flatMap(({ stands }) => stands.map((s) => s.mesh));
  }

  /** `time` is that of the island, whose wind they share. */
  moment(time: number): void {
    water.clock.value = time;
    water.swell.value = this.calm ? 0.06 : 0.3;
    for (const { stands } of this.standing.values()) for (const s of stands) s.moment(time - this.last);
    this.last = time;
  }

  private fell(kind: string): void {
    const gone = this.standing.get(kind);
    if (!gone) return;
    const { obstacles } = this.island;
    for (const o of gone.around) obstacles.splice(obstacles.indexOf(o), 1);
    for (const s of gone.stands) s.close();
    gone.stands[0]?.mesh.geometry.dispose();
    this.standing.delete(kind);
  }

  close(): void {
    this.closed = true;
    for (const kind of [...this.standing.keys()]) this.fell(kind);
  }
}
