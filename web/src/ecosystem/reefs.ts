// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Living reefs: skeletons of silica that stand on the land. They cannot move. They live on the dead around them, and on
// what those who shelter in them leave behind. They seed others like themselves nearby. When one starves its skeleton stays,
// and weathers away slowly. Like animals they are given no score, and nothing here looks at how many there are.
import { chance, type Chance } from '../creatures/exact';
import { CELLS, type Country, WIDE } from './country';
import { clamp, nudge, sq } from './genes';
import type { Ground } from './ground';
import type { Laws } from './laws';

/** `mesh`: how large a body its lattice lets in; `reach`: from how far it draws the dead; `ripe`: how large it grows before it
 * seeds; `far`: how far its young settle; `gift`: what each is given. */
export const REEF_GENES = ['mesh', 'reach', 'ripe', 'far', 'gift'] as const;
export const R = { mesh: 0, reach: 1, ripe: 2, far: 3, gift: 4 } as const;
export type Reef = {
  id: number; parent: number; generation: number; genes: number[];
  line: number[]; // everyone it comes from, from the first to itself
  x: number; y: number; // the middle of its first cell
  born: number; died: number; // the step, or 0 while it lives
  mass: number; store: number; // what it has built, and what it can still build or burn
  dead: number; guests: number; // what it has had from the dead, and from those who sheltered in it
  most: number; // the largest it has been: a ruin keeps its shape for as long as it stands
};
export type Coral = Pick<Reef, 'genes' | 'x' | 'y'> & { at: number; mass: number };

/** The heaviest animal its lattice lets in. Most animals come to weigh between 0.4 and 1.5. */
export const opening = (g: readonly number[]): number => 0.35 + 1.5 * g[R.mesh]!;
export const drawn = (g: readonly number[]): number => 1.5 + 5.5 * g[R.reach]!;
export const ripe = (g: readonly number[]): number => 5 + 16 * g[R.ripe]!;
/** How far it reaches around its middle, in metres. */
export const breadth = (mass: number): number => 0.5 + 0.55 * Math.sqrt(mass);
const SEEDLING = 0.4;
const [DRIFTS, COMES] = [6, 1500]; // how many drift ashore together at first, and at which step
const SPICULE = 4; // what one that the sea brings weighs

/** One that the sea brings: a spicule, wherever the waves throw it. */
function spicule(cells: ArrayLike<number>, at: number, c: Chance): Coral {
  const k = cells[Math.floor(c() * cells.length)]!;
  return { at, genes: [c(), c(), c() * 0.6, c(), c()], x: k % WIDE, y: Math.floor(k / WIDE), mass: SPICULE };
}
/** The first reefs of an island. */
export function drifted(seed: number, { land }: Country): Coral[] {
  const c = chance(Math.imul(seed, 31) + 7);
  const cells = [...land.keys()].filter((k) => land[k]);
  return Array.from({ length: DRIFTS }, () => spicule(cells, COMES, c));
}

export class Reefs {
  all: Reef[] = [];
  /** For each cell, the one that stands there and the heaviest it lets in, or 0. */
  readonly over = new Int32Array(CELLS);
  readonly opens = new Float64Array(CELLS);
  private known = new Map<number, Reef>();
  private next = 1;

  constructor(private readonly ground: Ground, private readonly laws: Laws) {}

  save = (): { all: Reef[]; next: number } => ({ all: this.all.map((r) => ({ ...r, genes: [...r.genes], line: [...r.line] })), next: this.next });
  restore({ all, next }: { all: Reef[]; next: number }): void {
    this.all = all.map((r) => ({ ...r, genes: [...r.genes], line: [...r.line] }));
    this.next = next;
    this.stand();
  }
  settle(): void {
    for (const r of this.all) for (const n of ['mass', 'store', 'most', 'dead', 'guests'] as const) r[n] = Math.fround(r[n]);
    this.stand();
  }
  total = (): number => this.all.reduce((sum, r) => sum + r.mass + r.store, 0);
  living = (): Reef[] => this.all.filter((r) => !r.died);

  /** Whether a body of this mass can be inside there. */
  shelters = (k: number, mass: number): boolean => this.opens[k]! > mass;
  /** Whether one is too large to go from one place into another. One that finds itself inside can always leave. */
  stops = (from: number, to: number, mass: number): boolean => this.over[to]! !== 0 && this.over[from] !== this.over[to] && this.opens[to]! <= mass;

  plant({ genes, x, y, mass }: Omit<Coral, 'at'>, tick: number): Reef {
    const id = this.next++;
    const r = { id, parent: 0, generation: 0, line: [id], dead: 0, guests: 0, genes: genes.map(Math.fround), x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, born: tick, died: 0, mass: mass / 2, store: mass / 2, most: mass / 2 };
    this.all.push(r);
    return r;
  }

  /** The sea brings another one now and then, however many there are, and takes as much from the soil. It is lost where one stands. */
  drift(tick: number, c: Chance): void {
    if (!this.laws.brings || tick <= COMES || tick % this.laws.brings) return;
    const { cells, soil } = this.ground;
    const one = spicule(cells, tick, c);
    let rich = 0;
    for (const k of cells) rich += soil[k]!;
    if (rich < 2 * one.mass || this.crowded(one.x + 0.5, one.y + 0.5)) return;
    for (const k of cells) soil[k] = soil[k]! * (1 - one.mass / rich);
    this.plant(one, tick);
    this.stand();
  }

  /** What is given off inside one feeds it in part; the rest is for the soil. */
  lodged(k: number, given: number): number {
    const id = this.over[k];
    const r = id ? this.known.get(id) : undefined;
    if (!r || r.died) return given;
    const kept = given * this.laws.lodging;
    r.store += kept;
    r.guests += kept;
    return given - kept;
  }

  /** Every so many steps: it feeds, spends, builds, seeds, and may starve. */
  live(tick: number, every: number, c: Chance): void {
    const { ground, laws } = this;
    const born: Reef[] = [];
    for (const r of this.all) {
      const k = ground.at(r.x, r.y);
      if (r.died) {
        const lost = Math.min(r.mass, (laws.weathers * r.most + 0.00002) * every);
        r.mass -= lost;
        ground.soil[k] = ground.soil[k]! + lost;
        continue;
      }
      const wide = drawn(r.genes);
      this.around(r, wide, (at, d) => {
        const bite = ground.remains[at]! * Math.min(0.5, laws.draws * every * (1 - d / (wide + 1)));
        ground.remains[at] = ground.remains[at]! - bite;
        r.store += bite;
        r.dead += bite;
      });
      const slow = Math.sqrt(r.mass) * Math.sqrt(Math.sqrt(r.mass));
      const cost = Math.min(r.store, laws.still * every * slow * (1 + 0.8 * r.genes[R.reach]!));
      r.store -= cost;
      ground.soil[k] = ground.soil[k]! + cost;
      if (r.store <= 1e-9) {
        r.died = tick;
        continue;
      }
      // it builds out of what it can spare
      const spare = r.store - 0.15 * r.mass;
      if (spare > 0 && r.mass < ripe(r.genes) * 1.3) {
        const built = Math.min(spare, laws.builds * every * slow);
        r.store -= built;
        r.mass += built;
        r.most = Math.max(r.most, r.mass);
      }
      const gift = SEEDLING * (1 + 5 * r.genes[R.gift]!);
      if (r.mass >= ripe(r.genes) && r.store > gift + 0.2 * r.mass) {
        r.store -= gift;
        const young = this.settles(r, c);
        if (young) born.push({ ...young, mass: gift / 2, store: gift / 2, most: gift / 2, born: tick });
        else ground.soil[k] = ground.soil[k]! + gift;
      }
    }
    // a ruin that is nearly dust is gone
    this.all = this.all.filter((r) => {
      if (!r.died || r.mass > 0.08 * r.most) return true;
      const k = ground.at(r.x, r.y);
      ground.soil[k] = ground.soil[k]! + r.mass + r.store;
      return false;
    });
    for (const r of born) {
      const id = this.next++;
      this.all.push({ ...r, id, line: [...r.line, id] });
    }
    this.stand();
  }

  /** A young one comes down where the wind takes it, and only lives on free ground. */
  private settles(r: Reef, c: Chance): Reef | null {
    const far = 3 + 30 * r.genes[R.far]!;
    const [dx, dy] = [2 * c() - 1, 2 * c() - 1];
    const genes = r.genes.map((v) => (c() < this.laws.reefOften ? Math.fround(clamp(v + nudge(c) * this.laws.reefFar)) : v));
    const [x, y] = [Math.floor(r.x + dx * far) + 0.5, Math.floor(r.y + dy * far) + 0.5];
    if (sq(dx) + sq(dy) > 1 || !this.ground.dry(x, y) || this.crowded(x, y)) return null;
    return { ...r, parent: r.id, generation: r.generation + 1, genes, x, y, died: 0, dead: 0, guests: 0 };
  }
  private crowded(x: number, y: number): boolean {
    return this.all.some((o) => sq(o.x - x) + sq(o.y - y) < sq(breadth(o.most) + this.laws.spaces));
  }

  /** Marks the ground each one covers. */
  private stand(): void {
    this.over.fill(0);
    this.opens.fill(0);
    this.known = new Map(this.all.map((r) => [r.id, r]));
    for (const r of this.all)
      this.around(r, breadth(r.most), (k) => {
        this.over[k] = r.id;
        this.opens[k] = opening(r.genes);
      });
  }
  private around(r: Reef, wide: number, f: (k: number, d: number) => void): void {
    const n = Math.floor(wide);
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const d = Math.sqrt(i * i + j * j);
        if (d <= wide && this.ground.dry(r.x + i, r.y + j)) f(this.ground.at(r.x + i, r.y + j), d);
      }
  }
}
