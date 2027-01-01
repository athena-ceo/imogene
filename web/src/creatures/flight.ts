// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Whether a creature can fly: it is let go high up, and has to stay there by the beat of its wings.
import { count, type Creature } from './genes';
import { grow } from './growth';
import { type Level, Life, STEP } from './life';

export type Flight = { worth: number; climb: number; speed: number; bob: number; sway: number; swing: number; dips?: number; fault?: string };
const NONE: Flight = { worth: 0, climb: -9, speed: 0, bob: 0, sway: 0, swing: 0 };
const HIGH = 60;
const LEAPS = { up: 0.22, on: 3.5 }; // how high its legs throw it, against its size, and how fast forward, in metres a second
/** How fast its legs send it up, in metres a second. */
const leaps = (size: number): number => Math.sqrt(2 * 9.8 * LEAPS.up * size);
const MEANS = 0.2; // the slope it means to climb at
const FOLDS = 0.25;
const WIDEST = 80; // degrees that a wing may go through between its highest and its lowest
const TORN = 0.9;

/** The ends of its wings: the last ring of each limb that carries it, and the ring it starts from. */
const ends = (life: Life): [number, number][] => {
  const { wings, rings, trunk } = life.body;
  return wings.flatMap(({ ring }): [number, number][] => {
    if (rings[ring + 1]?.limb === rings[ring]!.limb) return [];
    const root = rings.findIndex((r) => r.limb === rings[ring]!.limb);
    return root > trunk ? [[root, ring]] : [];
  });
};
/** How high the end of a wing is over where it starts, in degrees, seen from the trunk. */
const raised = (life: Life, [root, tip]: readonly [number, number]): number => {
  const mid = (r: number, k: number): number => (life.at[r * 12 + k]! + life.at[r * 12 + 6 + k]!) / 2;
  const d = [0, 1, 2].map((k) => mid(tip, k) - mid(root, k));
  const up = life.upward();
  return Math.asin(Math.max(-1, Math.min(1, d.reduce((s, v, k) => s + v * up[k]!, 0) / (Math.hypot(...d) + 1e-9)))) * 57.3;
};

export function flight(k: Creature, seconds = 7, drive = 1): Flight {
  if (!k.air || count(k.trunk) < 2) return { ...NONE, fault: 'no wings' };
  const body = grow(k);
  if (!body.wings.length || body.size > 8) return { ...NONE, fault: 'large' };
  const life = new Life(body, [0, HIGH, 0], 0, undefined, true);
  [life.drive, life.course] = [drive, MEANS];
  const [dx, dz] = [0, 2].map((i) => life.at[i]! - life.at[(body.trunk - 1) * 12 + i]!) as [number, number];
  const long = Math.hypot(dx, dz);
  // it begins as it would from the ground, by a leap
  const on = body.rises ? 0 : LEAPS.on / long;
  life.leap(dx * on, leaps(body.size), dz * on);
  const ground = life.centre()[1]!;
  let dips = 0;
  const tips = ends(life);
  const [settled, all] = [Math.round(2.5 / STEP), Math.round(seconds / STEP)];
  const swings = tips.map(() => [180, -180] as [number, number]);
  let from: number[] = [];
  const path: number[][] = [];
  let tilts = 0;
  let turned = 0; // a bell of the air should not spin
  let was = life.facing();
  for (let i = 0; i < all; i++) {
    life.step();
    if (i % 3) continue;
    const c = [...life.centre()];
    if (!c.every((v) => Math.abs(v) < 200)) return { ...NONE, fault: 'broken' };
    if (life.folded() < FOLDS || life.strain() > TORN) return { ...NONE, fault: 'torn' };
    dips = Math.max(dips, ground - c[1]!);
    if (i < settled) continue;
    if (!from.length) from = c;
    path.push(c);
    const is = life.facing();
    turned += Math.abs(Math.atan2(was[0] * is[1] - was[1] * is[0], was[0] * is[0] + was[1] * is[1]));
    was = is;
    tips.forEach((t, j) => {
      const a = raised(life, t);
      swings[j] = [Math.min(swings[j]![0], a), Math.max(swings[j]![1], a)];
    });
    const up = life.upward();
    tilts += Math.acos(Math.min(1, Math.max(-1, up[1])));
    if (i === settled + 60 && c[1]! - from[1]! < -4) return { ...NONE, climb: c[1]! - from[1]!, worth: 0.01 / (1 - (c[1]! - from[1]!)), fault: 'falls' };
  }
  const last = path.at(-1)!;
  const span = (path.length - 1) * 3 * STEP;
  const climb = (last[1]! - from[1]!) / span;
  const speed = Math.hypot(last[0]! - from[0]!, last[2]! - from[2]!) / span;
  // how far its body goes up and down around its way, against its size
  const bob = Math.sqrt(path.reduce((s, c, i) => s + (c[1]! - from[1]! - climb * i * 3 * STEP) ** 2, 0) / path.length) / body.size;
  const sway = tilts / path.length;
  const swing = Math.max(...swings.map(([a, b]) => b - a));
  const flies = 1 / (1 + Math.exp(-2.5 * (climb - 0.6)));
  const goes = body.rises ? 1 : Math.min(1, speed / (0.8 * body.size)) / (1 + 2 * Math.max(0, speed / (1.6 * body.size) - 1));
  const spins = body.rises ? turned / span : 0;
  const worth = (flies * (0.3 + 0.7 * goes)) / (1 + 4 * bob + (3 * dips) / body.size + 2 * spins + 1.2 * Math.max(0, sway - 0.2) + Math.max(0, swing - WIDEST) / 30);
  return { worth, climb, speed, bob, sway, swing, dips };
}

const towards = (from: number, to: number, by: number): number => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
type Spot = readonly [number, number, number];
type Doing = 'walks' | 'crouches' | 'flies' | 'lands';
const [LEANS, CLIMBS, EASY] = [1.1, 0.9, 0.22];
const VEERS = 0.45; // how far its nose leads it round, in radians
const TURNS = 1; // radians a second, at most // radians it leans at most, metres a second it climbs at most, and what beat is not worth its while
const CRUISES = 1.2; // how fast it likes to go, in its own sizes a second
const AHEAD = [0, 0.7, 1.5, 2.3]; // seconds
const CROUCH = 0.35; // seconds
const RUNS = 2.5; // metres ahead that it looks at before it leaps
const STRAIGHT = 1.2; // seconds before it turns
const FALLEN = 0.8; // seconds on the ground after which it folds its wings, and begins again
const [OPENS, SHUTS] = [3.5, 1.8]; // how fast its wings do, a second

/** Who decides what its wings do: how hard they beat, how far it leans, and when it comes down. It pushes nothing: whatever
 * it does, its wings or its legs do. */
export class Pilot {
  doing: Doing = 'walks';
  private since = 0;
  private rising = 0; // how fast it goes up, without the bounce of each beat
  private usual = 0.7;
  private down = 0;
  private fast = 0;
  private heading: Level = [0, 1];
  private turns = 0;
  private leant = 0;
  constructor(private life: Life, private ground: (x: number, z: number) => number) {}

  get grounded(): boolean {
    return this.doing === 'walks' || this.doing === 'crouches';
  }

  private now(doing: Doing): void {
    this.doing = doing;
    this.since = 0;
  }

  takeOff(): void {
    if (this.doing === 'walks') this.now('crouches');
  }
  land(): void {
    if (this.doing === 'flies') this.now('lands');
  }

  /** One step of its life, on its way to `goal`. */
  step(goal: Spot): void {
    const { life } = this;
    this.since += STEP;
    if (this.doing === 'walks') {
      life.drive = 1;
      life.aloft = towards(life.aloft, 0, SHUTS * STEP);
      life.drawn = towards(life.drawn, 0, 3 * STEP);
      life.tread = towards(life.tread, life.aloft > 0 ? 0 : 1, 2 * STEP);
    } else if (this.doing === 'crouches') {
      life.tread = 0;
      life.aloft = towards(life.aloft, 1, OPENS * STEP);
      life.drawn = this.since < CROUCH ? towards(life.drawn, 0.3, 1.5 * STEP) : 0;
      if (this.since >= CROUCH) {
        const nose = this.nose();
        const on = life.body.rises ? 0 : LEAPS.on;
        // uphill it leaps higher
        const [x, , z] = life.centre() as unknown as Spot;
        const slope = (this.ground(x + nose[0] * RUNS, z + nose[1] * RUNS) - this.ground(x, z)) / RUNS;
        const up = leaps(life.body.size) + on * Math.max(0, slope);
        life.leap(nose[0] * on, up, nose[1] * on);
        [this.rising, this.down, this.leant, this.turns, this.heading] = [up, 0, 0, 0, nose];
        this.now('flies');
      }
    } else this.fly(goal);
    life.step();
  }

  /** Which way its nose points, seen from above. */
  private nose(): Level {
    const { at, body } = this.life;
    const last = (body.trunk - 1) * 12;
    const [x, z] = [at[0]! + at[6]! - at[last]! - at[last + 6]!, at[2]! + at[8]! - at[last + 2]! - at[last + 8]!];
    const n = Math.hypot(x, z) + 1e-9;
    return [x / n, z / n];
  }

  private fly(goal: Spot): void {
    const { life, since } = this;
    const { body } = life;
    const landing = this.doing === 'lands';
    const [x, y, z] = life.centre() as unknown as Spot;
    const [vx, vy, vz] = life.velocity();
    this.rising += (vy - this.rising) * Math.min(1, STEP * body.flap * 1.2);
    const speed = Math.hypot(vx, vz);
    this.fast += (speed - this.fast) * STEP * 3;
    const over = y - this.ground(x, z);
    // it rises in time over what is in its way
    const clear = Math.max(...AHEAD.map((t) => this.ground(x + vx * t, z + vz * t))) + body.size * 0.6;
    life.aloft = Math.min(1, life.aloft + OPENS * STEP);
    const low = body.size * 0.5;
    const flare = landing && over < low + 0.6;
    life.drawn = Math.min(1, Math.max(0, life.drawn + (landing && over < low + 2 ? -2.5 : since > 0.25 || landing ? 2 : 0) * STEP));
    const [dx, dz] = [goal[0] - x, goal[2] - z];
    const away = Math.hypot(dx, dz) + 1e-9;
    if (body.rises) {
      const much = Math.min(0.35, away * 0.1);
      const to = [(dx / away) * Math.sin(much), Math.cos(much), (dz / away) * Math.sin(much)];
      life.upright = life.upright.map((v, k) => v + (to[k]! - v) * STEP * 2) as unknown as Spot;
    } else {
      const [hx, hz] = this.fast > 0.8 ? [vx / speed, vz / speed] : this.nose();
      // to its right when more than nothing
      const off = Math.atan2(hx * dz - hz * dx, hx * dx + hz * dz);
      // it leans until it turns as fast as it wants to, and less near the ground, where a wing would touch it
      const turned = Math.atan2(this.heading[0] * hz - this.heading[1] * hx, this.heading[0] * hx + this.heading[1] * hz) / STEP;
      this.heading = [hx, hz];
      this.turns += (Math.max(-3, Math.min(3, turned)) - this.turns) * STEP * 3;
      const wish = flare || since < STRAIGHT ? 0 : Math.max(-TURNS, Math.min(TURNS, off));
      const most = flare ? 0 : Math.min(LEANS, over / body.size) * Math.min(1, this.fast / (0.8 * CRUISES * body.size));
      this.leant = Math.max(-most, Math.min(most, this.leant + (wish - this.turns) * STEP * 1.2));
      life.veer += (wish * VEERS - life.veer) * STEP * 4;
      life.bank += (Math.max(-most, Math.min(most, this.leant + wish * 0.5)) - life.bank) * STEP * 4;
    }
    const wanted = landing ? (flare ? -0.35 : Math.max(-CLIMBS, -0.45 - over * 0.25)) : Math.max(-CLIMBS, Math.min(clear > y ? CLIMBS * 2 : CLIMBS, (Math.max(goal[1], clear) - y) * 0.4));
    // what it has too much of in speed, it spends on height, and the other way round
    const eager = this.fast / (CRUISES * body.size) - 1;
    life.trim += (body.trim + (flare ? 0.3 : 0) - life.trim) * STEP * 4;
    life.course += (Math.max(-0.5, Math.min(0.5, wanted / Math.max(1.5, this.fast) + eager * 0.1)) - life.course) * STEP * 5;
    // it beats as hard as it must, and glides when that is next to nothing
    const short = wanted - this.rising;
    // what it takes to stay level it learns as it goes, and beats harder or less for the moment; never so little that it stalls
    this.usual = Math.max(0.2, Math.min(1, this.usual + short * STEP * 0.3));
    const effort = since < 1 && !landing ? 1 : Math.max(0, Math.min(1.1, this.usual + short * 0.25 - (flare || body.rises ? 0 : Math.max(-1, Math.min(1, eager)) * 0.6)));
    life.drive = towards(life.drive, effort < EASY ? 0 : effort, 2.5 * STEP);
    life.tempo = 1;
    this.down = over < body.size * 0.16 ? this.down + STEP : 0;
    if (this.down > FALLEN) this.now('walks');
    if (landing && over < low + 0.05 + 0.1 * body.size && [...body.feet].some((r) => life.down(r))) this.now('walks');
  }
}
