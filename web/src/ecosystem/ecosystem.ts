// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The life of the island: animals look, move, eat, are eaten, breed and die, one step at a time. Nobody is given a score,
// no number is kept up by hand, and no animal is called a grazer or a hunter: its genes say what it can live on.
// The same seed and the same landings give the same history on every machine: there is only exact arithmetic here.
import { chance } from '../world/land';
import type { Chance } from '../creatures/exact';
import { alike, clamp, flesh, G, type Genome, leaves, mass, narrow, reach, signed, sq, topSpeed, unlike, young } from './genes';
import type { Country } from './country';
import { EVERY, Ground, type Season, WIDE } from './ground';
import { LAWS, type Laws } from './laws';
import { type Coral, type Reef, Reefs } from './reefs';
import { arriving, bent, type Bent, lately, type Mind, moved, taught, type Thinking } from './mind';

/** What a child inherits. */
export type Heir = { genes: Genome; mind: Mind };
export type Animal = {
  id: number; parent: number; generation: number; genes: Genome; kind: number; line: number;
  x: number; y: number; hx: number; hy: number; // where it is, and which way it faces
  wx: number; wy: number; pace: number; // which way it wishes to go, and how fast
  kin: number; // how many of its line are near
  store: number; // matter it can burn; its body is `mass` more
  age: number; span: number; busy: number; alive: boolean; unborn: Heir | null;
  // what its genes are worth, worked out once at birth
  born: number; // the step it was born in
  mind: Mind; memory: number[]; tired: number; hurt: number; // how it decides, what its senses have got used to, how out of breath it is, and how badly wounded
  // what it is doing, for whoever watches: nothing here depends on it
  mood: Mood; about: number; // and the one it is about, if there is one
  mass: number; top: number; sight: number; edge: number; leaves: number; flesh: number; burn: number; wide: number;
};

export type Mood = 'wander' | 'graze' | 'feed' | 'herd' | 'flee' | 'hunt' | 'rest';
/** What happened in the last step, for whoever watches. */
export type Event =
  | { what: 'strike'; by: number; on: number; hit: boolean; wounds: boolean; taken: number; meal: number } // the part of the prey it eats, and the steps that takes
  | { what: 'birth'; id: number; of: number }
  | { what: 'death'; id: number; animal: Animal; eaten: boolean };
/** Animals that look alike, because they have not grown far from the first of them. A new kind descends from another, or
 * from nobody: then its first animals came from the menagerie, and began a line. */
export type Kind = { id: number; of: number; line: number; first: Genome; from: number };
/** Some come ashore: the only thing a person does here. All of them descend from one creature, and have its behaviours. */
export type Landing = { at: number; line: number; genes: readonly number[]; mind?: Bent | null; x: number; y: number; many: number };
/** A whole moment, from which everything after can be lived again. */
export type Moment = { tick: number; animals: Animal[]; season: Season; reefs: { all: Reef[]; next: number }; kinds: Kind[]; kills: number; births: number; next: number; nextKind: number };

const AROUND = [0, 1, -1, WIDE, -WIDE, WIDE + 1];
const BIN = 8;
const BINS = Math.ceil(WIDE / BIN);
const THINK = 3; // each looks around once in so many steps
const GROWN = 60;
const [UNLIKE, SPREAD] = [0.08, 7]; // how far apart those who come ashore are, in their genes and in metres
const MATING = 0.7;
/** Once in so many steps every number is rounded, whether anyone keeps the moment or not: so one that is kept is exact. */
export const SETTLES = 250;

export class Ecosystem {
  readonly laws: Laws;
  readonly ground: Ground;
  readonly reefs: Reefs;
  animals: Animal[] = [];
  tick = 0;
  kills = 0;
  births = 0;
  events: Event[] = [];
  kinds = new Map<number, Kind>();
  private next = 1;
  private nextKind = 1;
  private bins: Animal[][] = Array.from({ length: BINS * BINS }, () => []);
  private seen: Animal[] = [];

  /** `landings` are all those there ever were, and may be added to from now on. */
  constructor(readonly seed: number, country: Country, readonly landings: Landing[] = [], laws: Partial<Laws> = {}, readonly corals: Coral[] = []) {
    this.laws = { ...LAWS, ...laws };
    this.ground = new Ground(seed, this.laws, country);
    this.reefs = new Reefs(this.ground, this.laws);
  }

  /** What each felt when it last thought, only where someone watches. Nothing that lives depends on it, and it is not kept. */
  thoughts: Map<number, Thinking> | null = null;

  save(): Moment {
    const { tick, kills, births, next, nextKind } = this;
    return { tick, kills, births, next, nextKind, kinds: [...this.kinds.values()], animals: this.animals.map(apart), season: this.ground.save(), reefs: this.reefs.save() };
  }

  /** The same island at a moment it was saved. What is lived from there changes nothing in what was saved. */
  restore({ animals, season, kinds, reefs, ...counts }: Moment): this {
    Object.assign(this, counts, { animals: animals.map(apart), kinds: new Map(kinds.map((k) => [k.id, k])) });
    this.ground.restore(season);
    this.reefs.restore(reefs);
    return this;
  }

  /** Everything there is, living or not. It never changes, but by a person's hand. */
  total(): number {
    return this.animals.reduce((sum, a) => sum + a.mass + a.store, this.ground.total() + this.reefs.total());
  }

  step(): void {
    this.tick++;
    this.events = [];
    const c = chance(Math.imul(this.seed ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(this.tick, 0x85ebca6b));
    if (this.tick % EVERY === 0) this.ground.grow(c);
    // reefs have a chance of their own, so that an island without any lives as it always did
    if (this.corals.length) {
      for (const r of this.corals) if (r.at === this.tick) this.reefs.plant(r, this.tick);
      if (this.tick % EVERY === 0) {
        const own = chance(Math.imul(this.seed ^ 0x2545f491, 0x9e3779b1) ^ Math.imul(this.tick, 0xc2b2ae35));
        this.reefs.drift(this.tick, own);
        this.reefs.live(this.tick, EVERY, own);
      }
    }
    for (const b of this.bins) b.length = 0;
    for (const a of this.animals) this.bins[Math.floor(a.y / BIN) * BINS + Math.floor(a.x / BIN)]!.push(a);
    for (const l of this.landings) if (l.at === this.tick) this.land(l, c);
    const born: Animal[] = [];
    for (const a of this.animals) {
      if (!a.alive) continue;
      if (a.busy > 0) a.busy--;
      if ((a.id + this.tick) % THINK === 0) this.think(a, c);
      this.live(a, c, born);
    }
    this.animals = this.animals.filter((a) => a.alive);
    this.animals.push(...born);
    if (this.tick % SETTLES === 0) this.settle();
  }

  /** Those who come bring what they are made of. */
  private land({ line, genes, mind, x, y, many }: Landing, c: Chance): void {
    const first = Float64Array.from(genes);
    const kind = this.found(0, line, first);
    const thinks = arriving(bent(mind));
    for (let k = 0; k < many; k++) {
      const own = first.map((v) => Math.fround(clamp(v + (c() - 0.5) * UNLIKE)));
      const [dx, dy] = away(c);
      const far = c() * SPREAD;
      const [ax, ay] = this.ground.dry(x + dx * far, y + dy * far) ? [x + dx * far, y + dy * far] : [x, y];
      this.animals.push(this.birth({ genes: own, mind: thinks }, ax, ay, mass(own), null, kind, c));
    }
  }

  private found(of: number, line: number, first: Genome): Kind {
    const kind = { id: this.nextKind++, of, line, first, from: this.tick };
    this.kinds.set(kind.id, kind);
    return kind;
  }

  /** What a child is: like its parent, or like another kind of the same line, or the first of a new one. */
  private kindOf(genes: Genome, parent: Animal): Kind {
    const own = this.kinds.get(parent.kind)!;
    if (alike(own.first, genes)) return own;
    let best: Kind | null = null;
    for (const k of this.kinds.values()) if (k.line === own.line && alike(k.first, genes) && (!best || unlike(k.first, genes) < unlike(best.first, genes))) best = k;
    return best ?? this.found(own.id, own.line, genes);
  }

  private settle(): void {
    this.ground.settle();
    this.reefs.settle();
    for (const a of this.animals) {
      for (const n of ['hx', 'hy', 'wx', 'wy', 'pace', 'store', 'tired', 'hurt'] as const) a[n] = Math.fround(a[n]);
      a.memory = a.memory.map(Math.fround);
      for (const n of ['x', 'y'] as const) {
        const v = Math.fround(a[n]);
        a[n] = Math.floor(v) === Math.floor(a[n]) ? v : Math.fround(v - 1 / 65536); // it stays where it stands
      }
    }
    // a kind is remembered while any of it lives, or anything that descends from it
    const needed = new Set<number>();
    for (const a of this.animals) for (let k = a.kind; k && !needed.has(k); k = this.kinds.get(k)!.of) needed.add(k);
    for (const k of this.kinds.keys()) if (!needed.has(k)) this.kinds.delete(k);
  }

  private birth({ genes, mind }: Heir, x: number, y: number, store: number, parent: Animal | null, kind: Kind, c: Chance): Animal {
    const m = mass(genes);
    const slow = Math.sqrt(Math.sqrt(m)); // the larger, the slower it lives (Kleiber 1932)
    const [hx, hy] = away(c);
    return {
      id: this.next++, parent: parent?.id ?? 0, generation: parent ? parent.generation + 1 : 0, genes, kind: kind.id, line: kind.line, x, y, hx, hy, wx: hx, wy: hy, pace: 0.3, kin: 0, store, age: 0, busy: 0, alive: true, unborn: null, born: this.tick, mood: 'wander', about: 0, mind, memory: [], tired: 0, hurt: 0,
      span: Math.floor(this.laws.span * slow * (0.7 + 0.6 * c())), mass: m, wide: Math.min(AROUND.length, Math.round(2 * m)), top: topSpeed(genes) * slow, sight: reach(genes), edge: narrow(genes),
      leaves: leaves(genes) * this.laws.fromLeaves, flesh: flesh(genes) * this.laws.fromFlesh, burn: this.laws.burn * (m / slow) * (1 + this.laws.seeing * sq(genes[G.sight]!)),
    };
  }

  /** How far off this one can be made out, against one in plain sight, when it moves at such a pace. */
  plain(a: Animal, k: number, pace: number): number {
    const { ground, laws } = this;
    const off = laws.hiding ? clamp(unblended(a.genes, ground, k, laws.woven) / laws.plain) : 1;
    const shows = off + (1 - off) * laws.stirs * pace;
    return (laws.glimpse + (1 - laws.glimpse) * shows) * (ground.thicket[k] || this.reefs.shelters(k, a.mass) ? 0.4 : 1);
  }
  /** How much it cares to be in this place: for the meal and, if its genes say so, for being hard to see there. */
  private lure(a: Animal, k: number): number {
    return this.meal(a, k) * (1 + 3 * a.genes[G.hide]! * (1 - this.plain(a, k, 0)));
  }
  /** How well a strike goes in on one that may be sheltered: a lattice too fine for the hunter keeps it out. */
  private exposed(a: Animal, b: Animal): number {
    const k = this.ground.at(b.x, b.y);
    return this.reefs.shelters(k, b.mass) && !this.reefs.shelters(k, a.mass) ? this.laws.refuge : 1;
  }
  private sees(a: Animal, b: Animal, dx: number, dy: number, d: number): boolean {
    if (d < this.laws.touch) return true;
    return d < a.sight && dx * a.hx + dy * a.hy > a.edge * d && d < a.sight * this.plain(b, this.ground.at(b.x, b.y), b.pace);
  }

  private think(a: Animal, c: Chance): void {
    const { ground, laws, seen } = this;
    const g = a.genes;
    const like = (b: Animal): boolean => ofAKind(a, b);
    const hungry = clamp(1 - a.store / (this.laws.full * a.mass));
    const r = Math.max(laws.calls, a.sight);
    let [fx, fy, afraid] = [0, 0, 0];
    let [mx, my, gx, gy, ox, oy, kin] = [0, 0, 0, 0, 0, 0, 0];
    let prey: Animal | null = null;
    let [best, far, threat] = [0, 0, 0];
    let line = 0;
    seen.length = 0;
    const hunts = laws.hunting && a.busy === 0 && a.flesh > 0.02 && hungry > 0.15;
    this.near(a, r, (b) => {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const d = Math.sqrt(dx * dx + dy * dy) + 1e-9;
      if (d > r) return;
      if (b.line === a.line && d < laws.calls) line++;
      const own = d < laws.calls && like(b);
      if (!own && !this.sees(a, b, dx, dy, d)) return;
      if (own || like(b)) {
        kin++;
        mx += dx;
        my += dy;
        gx += b.hx;
        gy += b.hy;
        if (d < 2) {
          ox -= (dx / d) * (1 - d / 2);
          oy -= (dy / d) * (1 - d / 2);
        }
        return;
      }
      if (laws.hunting && b.flesh > 0.25 && a.mass < 1.3 * b.mass) {
        const near = 1 / (d + 1);
        fx -= (dx / d) * near;
        fy -= (dy / d) * near;
        if (near > afraid) [afraid, threat] = [near, b.id];
      }
      if (hunts && b.mass < 1.3 * a.mass) seen.push(b);
    });
    a.kin = line;
    // the best prey: a good meal, near, and on its own
    for (const b of seen) {
      const d = Math.sqrt(sq(b.x - a.x) + sq(b.y - a.y)) + 1e-9;
      const worth = ((Math.min(b.mass + b.store, laws.full * a.mass - a.store) * a.flesh) / (d + 3) / this.crowd(b)) * (1 - laws.heeds * (1 - this.plain(b, ground.at(b.x, b.y), b.pace))) * (1 + laws.picks * b.hurt) * this.exposed(a, b);
      if (worth > best) [best, prey, far] = [worth, b, d];
    }
    // the best leaves, or remains, among a few places it can see
    const here = this.lure(a, ground.at(a.x, a.y));
    let [tx, ty, food] = [0, 0, here / 2];
    let [sx, sy, safe] = [0, 0, Infinity];
    for (let k = 2 + Math.floor(a.sight / 2); k > 0; k--) { // good eyes see more places, and further
      const [ux, uy] = away(c);
      const d = 1 + c() * c() * Math.max(1, a.sight - 1);
      const [x, y] = [a.x + ux * d, a.y + uy * d];
      if (!ground.dry(x, y) || (d > this.laws.touch && ux * a.hx + uy * a.hy < a.edge)) continue;
      if (d < safe && this.reefs.shelters(ground.at(x, y), a.mass)) [sx, sy, safe] = [ux, uy, d];
      const worth = this.lure(a, ground.at(x, y)) / (d + 2);
      if (worth > food) [food, tx, ty] = [worth, ux, uy];
    }
    const at = ground.at(a.x, a.y);
    const [eat, hunt, flee, herd, rest] = laws.minds
      ? moved(a.mind, {
          hunger: hungry, danger: clamp(afraid * 3), prey: clamp(best * 3), food: clamp(Math.max(here, food * 3)), company: kin / (kin + 4), tired: a.tired, age: a.age / a.span,
          hidden: 1 - this.plain(a, at, 0), sheltered: ground.thicket[at] || this.reefs.shelters(at, a.mass) ? 1 : 0, ripe: a.age < GROWN ? 0 : clamp(a.store / a.mass / 2), hurt: a.hurt,
        }, a.memory) as [number, number, number, number, number]
      : [hungry, 1, 1, 1, 0];
    if (laws.minds) this.thoughts?.set(a.id, lately());
    if (a.busy && !afraid) {
      a.mood = 'rest'; // it stays at its prey, or where it missed it
      a.pace = 0;
      return;
    }
    let [wx, wy] = [a.hx * 0.35, a.hy * 0.35];
    let pace = 0.35;
    a.mood = a.busy ? 'rest' : 'wander';
    if (prey && best * hunt > food * 0.5) {
      a.mood = 'hunt';
      a.about = prey.id;
      if (far < this.laws.touch) return this.strike(a, prey, c);
      wx += ((prey.x - a.x) / far) * 2;
      wy += ((prey.y - a.y) / far) * 2;
      pace = 1;
    } else {
      wx += tx * eat * 1.5;
      wy += ty * eat * 1.5;
      if (!tx && !ty && here > 0.1) {
        pace = 0.08; // it stays where it eats well
        a.mood = a.leaves > a.flesh ? 'graze' : 'feed';
      }
    }
    if (kin && laws.herding) {
      const much = herd * 1.2 * (afraid ? laws.alarm : laws.ease); // a herd closes up when a hunter comes (Hamilton 1971)
      const [apart, along, together] = [g[G.apart]! * 2.4, signed(g[G.along]!) * much, signed(g[G.together]!) * much];
      const [m, w] = [Math.sqrt(mx * mx + my * my) + 1e-9, Math.sqrt(gx * gx + gy * gy) + 1e-9];
      const off = clamp((m / kin - laws.loose) / 3); // nobody hurries to where it already is
      wx += ox * apart + (gx / w) * along + (mx / m) * off * together;
      wy += oy * apart + (gy / w) * along + (my / m) * off * together;
      const drawn = 0.35 * Math.min(1, Math.abs(along) * (w / kin) + Math.abs(together) * off);
      if (drawn > 0.2 && drawn > pace) a.mood = 'herd';
      pace = Math.max(pace, drawn);
    }
    if (afraid) {
      const w = Math.sqrt(fx * fx + fy * fy) + 1e-9;
      const fear = g[G.fear]! * 5 * flee;
      const inside = this.reefs.shelters(at, a.mass);
      if (!inside) {
        wx += (fx / w) * fear + sx * fear * 1.5; // away, and to a lattice that lets it in if it sees one
        wy += (fy / w) * fear + sy * fear * 1.5;
      }
      pace = inside ? 0.05 : Math.max(pace, Math.min(1, fear / 2)); // it keeps still inside
      a.mood = 'flee';
      a.about = threat;
    }
    if (!ground.dry(a.x + a.hx * 3, a.y + a.hy * 3)) {
      const [ix, iy] = [WIDE / 2 - a.x, WIDE / 2 - a.y];
      const w = Math.sqrt(ix * ix + iy * iy) + 1e-9;
      wx += (ix / w) * 1.5;
      wy += (iy / w) * 1.5;
    }
    const w = Math.sqrt(wx * wx + wy * wy) + 1e-9;
    a.wx = wx / w;
    a.wy = wy / w;
    a.pace = pace * (1 - clamp(rest));
    if (rest > 0.5 && a.mood !== 'flee') a.mood = 'rest';
  }

  /** The part it can use of the plants of a place. Sand, meadow and rock each have their own, and nobody is at home on all:
   * so several lines find room beside each other, where on one food the best alone would remain (Gause 1934). */
  private uses(a: Animal, k: number): number {
    return a.leaves * Math.max(0.1, 1 - this.laws.choosy * Math.abs(a.genes[G.taste]! - this.ground.hue[k]!));
  }

  /** What a place offers this one, to eat now. */
  private meal(a: Animal, k: number): number {
    return Math.max(0, this.ground.plant[k]! - this.laws.root) * this.uses(a, k) + this.ground.remains[k]! * a.flesh;
  }

  /** Among how many of its own it stands. A strike succeeds that many times less often (Olson and others 2013). They are
   * counted whether the hunter's eyes reach them or not: at first only those in its sight were, and hunters went blind so
   * as not to be confused. */
  private crowd(b: Animal): number {
    if (!this.laws.confusion) return 1;
    const r = this.laws.crowd;
    let n = 1;
    this.near(b, r, (o) => {
      if (sq(o.x - b.x) + sq(o.y - b.y) < r * r && ofAKind(b, o)) n++;
    });
    return n;
  }

  /** Whoever else may be within so far of this one, and a little further. */
  private near(a: Animal, r: number, f: (b: Animal) => void): void {
    for (let j = Math.max(0, Math.floor((a.y - r) / BIN)); j <= Math.min(BINS - 1, Math.floor((a.y + r) / BIN)); j++)
      for (let i = Math.max(0, Math.floor((a.x - r) / BIN)); i <= Math.min(BINS - 1, Math.floor((a.x + r) / BIN)); i++) for (const b of this.bins[j * BINS + i]!) if (b !== a && b.alive) f(b);
  }

  private strike(a: Animal, b: Animal, c: Chance): void {
    const covered = this.ground.thicket[this.ground.at(b.x, b.y)] ? 0.35 : 1;
    a.pace = 0;
    const d = Math.sqrt(sq(b.x - a.x) + sq(b.y - a.y)) + 1e-9;
    [a.wx, a.wy] = [(b.x - a.x) / d, (b.y - a.y) / d];
    const aim = (this.laws.aim * covered * this.exposed(a, b) * a.mass) / (a.mass + 0.6 * b.mass) / this.crowd(b);
    const by = c() / aim; // up to 1 it kills, and a little further off it wounds
    const wounds = this.laws.wounding && by > 1 && by <= 1 + this.laws.grazes;
    if (wounds) b.hurt = Math.min(1, b.hurt + this.laws.gash * (0.5 + c()));
    const hit = by <= 1 || b.hurt >= 1;
    const most = Math.max(0, this.laws.full * a.mass - a.store) / a.flesh;
    const eaten = Math.min(most, b.mass + b.store);
    const [taken, meal] = hit ? [eaten / (b.mass + b.store), Math.round(this.laws.sits + (this.laws.chews * eaten) / a.mass)] : [0, 0];
    this.events.push({ what: 'strike', by: a.id, on: b.id, hit, wounds: wounds && !hit, taken, meal });
    if (!hit) {
      a.busy = 10; // it missed, and has to get its breath back
      return;
    }
    this.kills++;
    b.alive = false;
    this.events.push({ what: 'death', id: b.id, animal: b, eaten: true });
    const k = this.ground.at(b.x, b.y);
    this.ground.remains[k] = this.ground.remains[k]! + b.mass + b.store;
    a.store += this.ground.scavenge(k, eaten, a.flesh);
    a.busy = meal;
  }

  private live(a: Animal, c: Chance, born: Animal[]): void {
    const { ground } = this;
    // move
    let [hx, hy] = [a.hx + a.wx * 0.3, a.hy + a.wy * 0.3];
    const w = Math.sqrt(hx * hx + hy * hy) + 1e-9;
    [hx, hy] = [hx / w, hy / w];
    const v = a.top * a.pace * (1 - this.laws.tires * a.tired) * (1 - this.laws.lames * a.hurt);
    a.tired = clamp(a.tired + this.laws.winded * sq(a.pace) - this.laws.breath * sq(1 - a.pace));
    if (ground.dry(a.x + hx * v, a.y + hy * v) && !this.reefs.stops(ground.at(a.x, a.y), ground.at(a.x + hx * v, a.y + hy * v), a.mass)) {
      a.x += hx * v;
      a.y += hy * v;
    } else [hx, hy] = away(c);
    [a.hx, a.hy] = [hx, hy];
    const k = ground.at(a.x, a.y);
    // burn
    const healed = Math.min(a.hurt, this.laws.heals * sq(1 - a.pace)); // the stiller, the sooner
    a.hurt -= healed;
    const cost = Math.min(a.store, a.burn * (1 + this.laws.ills * a.kin) + this.laws.work * a.mass * v * v + this.laws.mending * a.mass * healed);
    a.store -= cost;
    ground.soil[k] = ground.soil[k]! + this.reefs.lodged(k, cost);
    a.age++;
    // eat
    const room = this.laws.full * a.mass - a.store;
    const mouth = this.laws.bite * Math.sqrt(a.mass * Math.sqrt(a.mass));
    const diet = a.genes[G.diet]!;
    if (room > 0.05 && a.busy === 0) {
      if (a.leaves > 0.05)
        for (let n = 0; n < a.wide; n++) {
          const by = k + AROUND[n]!; // the larger it is, the more ground it reaches
          if (ground.land[by]) a.store += ground.graze(by, ((mouth * (1 - diet)) / a.wide) * clamp((ground.plant[by]! - this.laws.root) / this.laws.sward), this.uses(a, by));
        }
      if (a.flesh > 0.02 && ground.remains[k]! > 0) a.store += ground.scavenge(k, mouth * diet * 3, a.flesh);
    }
    if (a.store <= 0 || a.age > a.span) {
      a.alive = false;
      this.events.push({ what: 'death', id: a.id, animal: a, eaten: false });
      ground.remains[k] = ground.remains[k]! + a.mass + a.store;
      return;
    }
    this.breed(a, c, born);
  }

  /** A young one is conceived first, and born once its parent can afford it: were it tried anew at each step, the
   * smallest would always be the first one could afford, and size would never be a choice. */
  private breed(a: Animal, c: Chance, born: Animal[]): void {
    if (a.age < GROWN || a.store < a.mass) return;
    if (!a.unborn) {
      const other = c() < MATING ? this.mate(a) : null;
      const { often, far, rethinks } = this.laws;
      a.unborn = { genes: young(a.genes, other?.genes ?? null, c, often, far), mind: taught(a.mind, other?.mind ?? null, c, rethinks, far) };
    }
    const heir = a.unborn;
    const { genes } = heir;
    const m = mass(genes);
    const gift = m * (0.5 + 0.6 * genes[G.gift]!);
    const needs = m + gift + 0.2 * a.mass;
    if (needs > 0.95 * this.laws.full * a.mass) a.unborn = null; // more than it could ever carry
    if (a.store < needs) return;
    a.unborn = null;
    a.store -= m + gift;
    this.births++;
    const child = this.birth(heir, a.x, a.y, gift, a, this.kindOf(genes, a), c);
    this.events.push({ what: 'birth', id: child.id, of: a.id });
    born.push(child);
  }

  private mate(a: Animal): Animal | null {
    for (const b of this.bins[Math.floor(a.y / BIN) * BINS + Math.floor(a.x / BIN)]!) if (b !== a && b.alive && b.age > GROWN && ofAKind(a, b)) return b;
    return null;
  }
}

/** How far a coat is from the ground of a place, in shade and in pattern: from 0, when they are the same. */
export const unblended = (g: Genome, ground: Ground, k: number, woven: number): number =>
  Math.sqrt(sq(g[G.coat]! - ground.hue[k]!) + woven * (sq(g[G.coarse]! - ground.coarse[k]!) + sq(g[G.strong]! - ground.strong[k]!)));

/** They herd with, breed with and spare only their own. */
export const ofAKind = (a: Animal, b: Animal): boolean => a.line === b.line && alike(a.genes, b.genes);

/** One that goes on by itself: its memory is the only part of it that is written over. */
const apart = (a: Animal): Animal => ({ ...a, memory: [...a.memory] });

/** Some direction, all as likely. */
function away(c: Chance): [number, number] {
  for (;;) {
    const [x, y] = [2 * c() - 1, 2 * c() - 1];
    const d = x * x + y * y;
    if (d > 0.01 && d < 1) return [x / Math.sqrt(d), y / Math.sqrt(d)];
  }
}
