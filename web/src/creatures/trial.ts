// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Whether a creature can move. This says who is able, never who is beautiful: that is for a person to say.
import { type Chance, chance } from './exact';
import { count, type Creature, mate, mutate, random, unlike } from './genes';
import { flight } from './flight';
import { grow } from './growth';
import { type Level, Life, STEP } from './life';

/** `way` is where it goes in a second, seen from its own body: forwards, backwards, or like a crab. */
/** `grace` is 1 for one who sets its feet down where they stay, with its back level and its head still, and less for one who scrambles. */
export type Ability = { able: number; grace: number; far: number; way: Level; fault?: 'slow' | 'large' | 'restless' | 'broken' | 'torn' | 'shaking' | 'rolling' | 'toppling' | 'blind' | 'still' | 'sinks' };
const NONE: Ability = { able: 0, grace: 0, far: 0, way: [1, 0] };
const POINTS = 720;
const OPEN = 40; // metres above the ground, where a swimmer cannot push on it
const STEADY = 0.75; // how upright one who walks has to stay, from 1: what tumbles along goes fast, and nowhere it wants
const TOPPLES = 0.06; // of its size, outside its feet, at which the middle of its weight would pull it over
const AHEAD = 0.5; // how nearly one who walks has to go where its eyes are, from 1: straight at it
const CREEPS = 0.05; // what only sinks or settles goes nowhere
const BRISK = 3; // times its own size in ten seconds: going faster than this is hardly better
const FOLDS = 0.45; // how straight a joint has to stay in water, where nothing else would stop it from turning inside out
const STREAMS = 3; // the same for one that swims with its arms apart
const NODS = 6; // how much less able one is that swings its head about
const HOPE = 0.7; // of what is asked, in the first moments
const TORN = 1.1; // flesh stretched to more than twice its length

/** Where its eyes are from its middle, seen from its own body, or nothing if it has none, or has them all round. */
export function gaze(life: Life): Level | null {
  const { eyes, size } = life.body;
  if (!eyes.length) return null;
  const middle = life.centre();
  let [x, z] = [0, 0];
  for (const { ring } of eyes)
    for (let i = ring * 12; i < ring * 12 + 12; i += 3) {
      x += (life.at[i]! - middle[0]!) / (4 * eyes.length);
      z += (life.at[i + 2]! - middle[2]!) / (4 * eyes.length);
    }
  if (Math.hypot(x, z) < 0.08 * size) return null;
  const [fx, fz] = life.facing();
  return [x * fx + z * fz, z * fx - x * fz];
}

/** How nearly it goes where it looks: 1 straight ahead, 0 like a crab, -1 backwards. */
export const ahead = (way: Level, look: Level): number => (way[0] * look[0] + way[1] * look[1]) / (Math.hypot(...way) * Math.hypot(...look) + 1e-9);

/** Let it live for a while, alone. `able` is how many times its own size it travels in ten seconds, less if it only circles
 * or shakes, or does not go quite where its eyes are. One that is far from being as able as `least` is not watched to the end. */
export function trial(k: Creature, seconds = 9, least = 0): Ability {
  if (count(k.trunk) < 2) return { ...NONE, fault: 'still' };
  const body = grow(k);
  if (body.points.length > POINTS * 3 || body.size > 8) return { ...NONE, fault: 'large' };
  if (!Life.restful(body)) return { ...NONE, fault: 'restless' };
  const life = new Life(body, [0, body.afloat ? OPEN : 0, 0]);
  const look = body.jets ? null : gaze(life); // whoever goes by jet does so away from its eyes
  const settled = Math.round(2.5 / STEP);
  const all = Math.round(seconds / STEP);
  const mark = Math.round(0.5 / STEP);
  let from: number[] = [];
  let last: number[] = [];
  let path = 0;
  let way: Level = [0, 0];
  const manner = body.afloat ? new Drift(life) : new Manner(life);
  for (let i = 0; i <= all; i++) {
    life.step();
    if (i === settled && !body.afloat) life.weigh();
    if (i >= settled) manner.watch();
    if (body.afloat && i % 7 === 0 && life.folded() < FOLDS) return { ...NONE, fault: 'torn' };
    if (i < settled || (i - settled) % mark) continue;
    const c = [...life.centre()];
    if (!c.every((v) => Math.abs(v) < 100)) return { ...NONE, fault: 'broken' };
    if (!from.length) from = c;
    else {
      const [x, z] = [c[0]! - last[0]!, c[2]! - last[2]!];
      const [fx, fz] = life.facing();
      way = [way[0] + x * fx + z * fz, way[1] + z * fx - x * fz];
      path += Math.hypot(x, c[1]! - last[1]!, z);
    }
    last = c;
    if (!body.afloat && life.upward()[1] < STEADY) return { ...NONE, fault: 'rolling' };
    if (life.strain() > TORN) return { ...NONE, fault: 'torn' };
    if (i === settled + mark * 4 && path < 0.02 * body.size) return { ...NONE, fault: 'still' };
    if (least && i === settled + mark * 5) {
      const pace = (Math.hypot(c[0]! - from[0]!, c[2]! - from[2]!) / body.size) * (10 / (mark * 5 * STEP));
      if (pace < least * HOPE || (look && ahead(way, look) < 0)) return { ...NONE, fault: 'slow' };
    }
  }
  const far = Math.sqrt((last[0]! - from[0]!) ** 2 + (last[1]! - from[1]!) ** 2 + (last[2]! - from[2]!) ** 2);
  const straight = far / (path + 1e-6);
  if (life.toppling() > TOPPLES * body.size) return { ...NONE, fault: 'toppling' };
  if (path / body.size > 16) return { ...NONE, fault: 'shaking' };
  const span = (all - settled) * STEP;
  const seen = look ? ahead(way, look) : 1;
  const able = ((far / body.size) * 10 * (0.4 + 0.6 * straight)) / span;
  if (able < CREEPS) return { ...NONE, fault: 'still' };
  way = [way[0] / span, way[1] / span];
  // a jet leaves past the arms, so that the other end goes first
  const first = body.jets ? Math.max(0, life.leads([0, 1, 2].map((k) => last[k]! - from[k]!))) : 1;
  if (seen < AHEAD) return { ...NONE, way, fault: 'blind' };
  return { able: able * seen * first, grace: manner.grace(), far, way };
}

/** How steadily one swims: its back up, and its nose where it goes. */
class Drift {
  private much = 0;
  private many = 0;
  private was: Level;
  private held: number[] | null;
  constructor(private life: Life) {
    this.was = life.facing();
    this.held = this.head();
  }

  watch(): void {
    const { life, was } = this;
    const [x, y, z] = life.upward();
    const now = life.facing();
    // a bell may turn about its own line without anyone seeing it
    const yaw = life.body.rises ? 0 : Math.abs(now[0] * was[1] - now[1] * was[0]) / STEP;
    this.much += Math.acos(Math.min(1, Math.max(-1, x * life.upright[0] + y * life.upright[1] + z * life.upright[2]))) * 3 + yaw * 0.6;
    if (this.held) this.much += (Math.hypot(...this.head()!.map((v, k) => v - this.held![k]!)) / life.body.size) * NODS;
    if (life.body.arms.length) this.much += life.spread() * STREAMS;
    this.many++;
    this.was = now;
  }

  /** Where its first eye is from its middle, seen from its own body. */
  private head(): number[] | null {
    const { life } = this;
    const [eye] = life.body.eyes;
    if (!eye) return null;
    const c = life.centre();
    const d = [0, 1, 2].map((k) => life.at[eye.ring * 12 + k]! - c[k]!);
    const [fx, fz] = life.facing();
    return [d[0]! * fx + d[2]! * fz, d[1]!, d[2]! * fx - d[0]! * fz];
  }

  grace(): number {
    return 1 / (1 + this.much / this.many);
  }
}

/** How it carries itself as it goes. */
class Manner {
  private slid = 0;
  private gone = 0;
  private many = 0;
  private feet: Level[] = [];
  private was: Level | null = null;
  private heights: [number, number][]; // of its back and of its head: their sum, and that of their squares

  constructor(private life: Life) {
    this.heights = [[0, 0], [0, 0]];
  }

  watch(): void {
    const { life } = this;
    const { feet, eyes } = life.body;
    const [x, y, z] = life.centre() as unknown as [number, number, number];
    const now = feet.map((r): Level => [life.at[r * 12]!, life.at[r * 12 + 2]!]);
    if (this.was) {
      this.gone += Math.hypot(x - this.was[0], z - this.was[1]);
      now.forEach(([a, b], i) => {
        if (life.down(feet[i]!)) this.slid += Math.hypot(a - this.feet[i]![0], b - this.feet[i]![1]) / feet.length;
      });
    }
    [this.was, this.feet] = [[x, z], now];
    this.many++;
    const head = eyes.length ? life.at[eyes[0]!.ring * 12 + 1]! : y;
    [y, head].forEach((h, i) => {
      this.heights[i]![0] += h;
      this.heights[i]![1] += h * h;
    });
  }

  grace(): number {
    const [back, head] = this.heights.map(([sum, squares]) => Math.sqrt(Math.max(0, squares / this.many - (sum / this.many) ** 2)) / this.life.body.size) as [number, number];
    return 1 / (1 + 2 * (this.slid / (this.gone + 1e-6)) + 25 * back + 8 * head);
  }
}

const SINKS = 0.2; // metres a second: one that climbs no faster than this hardly gets off the ground
const LAME = 0.1; // one that flies has to walk no better than this

/** What a creature is able to do where it lives. One that flies is judged in the air, and has to walk a little too, unless it is a bell. */
export function ability(k: Creature, seconds = 9, least = 0): Ability {
  if (!k.air) return trial(k, seconds, least);
  const { worth, climb, speed } = flight(k);
  if (climb < SINKS) return { ...NONE, fault: 'sinks' };
  const walk = trial(k, seconds);
  if (k.plan !== 'bell' && walk.able < LAME) return { ...walk, able: 0 };
  return { able: worth, grace: 1, far: speed * seconds, way: walk.way };
}

export type Known = { creature: Creature; able: number };

/** What evolution looks for: one who gets somewhere, and carries itself well. At `least` so well, or it need not be known how well. */
export function judge(creature: Creature, least = 0): Known {
  const { able, grace } = ability(creature, 9, least);
  return { creature, able: (able / (1 + able / BRISK)) * grace };
}

/** A population that learns to move, as in Karl Sims' work of 1994: a fifth survive, and breed the rest. */
export function* evolve(seed: number, skins: number, size: number, generations: number, wanted: (k: Creature) => boolean = () => true, first?: Creature, body: 'kept' | 'free' = 'free'): Generator<Known[]> {
  const c: Chance = chance(seed);
  const fresh = (): Creature => {
    for (;;) {
      const k = first ? mutate(first, c, skins, 0.9, body) : random(c, skins);
      if (wanted(k)) return k;
    }
  };
  let all = Array.from({ length: size }, () => judge(fresh()));
  for (let g = 0; g < generations; g++) {
    all.sort((x, y) => y.able - x.able);
    const kept: Known[] = [];
    for (const k of all) {
      if (kept.length >= size / 5) break;
      if (kept.every((o) => unlike(o.creature, k.creature) > 0.25)) kept.push(k); // near twins would take over
    }
    yield kept;
    if (g === generations - 1) return;
    const one = (): Known => kept[Math.floor(c() ** 1.5 * kept.length)]!;
    all = [...kept];
    while (all.length < size) {
      const roll = c();
      const child = roll < 0.05 ? fresh() : roll < 0.3 && body === 'free' ? mutate(mate(one().creature, one().creature, c), c, skins, 0.2, body) : mutate(one().creature, c, skins, 0.25 + 0.4 * c(), body);
      if (wanted(child)) all.push(judge(child));
    }
  }
}
