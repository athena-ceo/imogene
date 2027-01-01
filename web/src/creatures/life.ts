// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A living body: springs, some of which are muscles, on dry land or in water. Every force here acts between two points
// of the body, or comes from the ground or the water, so nothing can push itself along by its own bootstraps.
import { cos, sin } from './exact';
import type { Body } from './growth';

export const STEP = 1 / 60;
/** A step is lived in parts: more of them on land, where legs need to be stiff enough to stand on. */
const PARTS = { water: 4, land: 12 };
const WEIGHT = 9.8;
const SUNK = 4; // under water, most of a weight is carried
const AIR = 0.004; // how thick it is, against water
const DENSE = 0.6; // how dense the air is, against flesh: more than ours, so that what is as large as a person flies slowly
const LIFTS = 3.4;
const EDGE = 0.75; // how much of what pushes a wing back its rounded edge gives back
const STALLS = 0.45; // the sine of the angle at which the air leaves that edge
const RUBS = 0.025;
const SLIPS = 0.04; // a body, against a plate as large
const GRIP = 0.9;
const GLIDE = 0.08; // the same along the belly of a snake, whose scales catch only what they cross
const CALM = 0.4;
const FIRM = 90; // how hard one with a sense of balance is turned back up, a second and a second, for each radian
const STILL = 14; // and how hard its falling is stopped, a second
const BEARS = 0.03; // of its weight, carried by what counts as a foot
const FLOATS = 16; // the same for one that lives in water, turned up by the air it carries above its weight
const BRACED = 0.3;
const TAIL = 100; // how firmly its nose is brought round in the air
const HOLDS = 0.7; // how far its nose follows where it means to go, and not where the air takes it
const DIVES = 1; // the steepest it points its nose, as a slope
const [HANGS, HELD] = [300, 45]; // both, for a bell in the air: no beat of five petals is quite even
const STEADY = 7; // how hard its turning is stopped, a second: fins hold it, and nothing spins that has any
const SINKS = 0.5; // what a bell weighs under water, against its beat
const JET = 12; // how hard the water that leaves a body pushes it, in metres for all that it holds
const MOST = 0.22; // of its length that flesh is asked to give, or an arm would turn inside out
const REACH = 0.42; // radians that each length of an arm may bend, as it feels about
const KNOCKED = 40; // metres above any ground
const WAKING = 1.2; // seconds in which the muscles come to their full strength

/** How high the ground is at a place. */
export type Ground = (x: number, z: number) => number;
const LEVEL: Ground = () => 0;
const TOUCHES = 0.035; // metres from the ground at which a foot is on it
const BESIDE = 0.3; // metres over which a slope is felt

export type Level = [x: number, z: number];
const SACS = 0.03; // square metres across: what is thicker holds air, and weighs no more
const HINGED = 0.1; // how bent a joint of one that flies may get
const EASED = 0.012; // metres, in a part of a step
type Place = readonly [number, number, number];

/** A ring: its middle, and which way its right, its top and its front are, square to each other. */
function seen(at: Float64Array, ring: number): [middle: Place, right: Place, top: Place, front: Place] {
  const c = ring * 12;
  const p = (i: number, d: number): number => at[c + i * 3 + d]!;
  const unit = ([x, y, z]: Place): Place => {
    const n = Math.sqrt(x * x + y * y + z * z) + 1e-12;
    return [x / n, y / n, z / n];
  };
  const over = (i: number, j: number): Place => [p(i, 0) - p(j, 0), p(i, 1) - p(j, 1), p(i, 2) - p(j, 2)];
  const mean = (d: number): number => (p(0, d) + p(1, d) + p(2, d) + p(3, d)) / 4;
  const r = unit(over(0, 2));
  const [x, y, z] = over(1, 3);
  const slant = x * r[0] + y * r[1] + z * r[2];
  const u = unit([x - r[0] * slant, y - r[1] * slant, z - r[2] * slant]);
  return [[mean(0), mean(1), mean(2)], r, u, [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]]];
}

/** Where the points of a ring are, as another ring sees them. */
function placed(points: Float64Array, ring: number, other: number): Float64Array {
  const [m, ...ways] = seen(points, other);
  return Float64Array.from({ length: 12 }, (_, i) => {
    const [way, p] = [ways[i % 3]!, ring * 12 + i - (i % 3)];
    return way.reduce((sum, v, d) => sum + v * (points[p + d]! - m[d]!), 0);
  });
}

/** Where a ring of hair is, as the ring that its hair grows from sees it. */
function rooted({ rings, points }: Body, ring: number): { on: number; from: Float64Array } {
  let first = ring;
  while (rings[first]!.before >= 0) first = rings[first]!.before;
  const { on } = rings[first]!;
  return { on, from: placed(points, ring, on) };
}

/** How far the point [0, 0] is from the smallest shape without a dent that holds all of these. */
export function outside(points: readonly Level[]): number {
  let least = Infinity;
  let [left, right] = [false, false];
  let around = points.length > 2;
  for (const [i, p] of points.entries()) {
    least = Math.min(least, Math.sqrt(p[0] * p[0] + p[1] * p[1]));
    for (const q of points.slice(i + 1)) {
      const [x, z] = [q[0] - p[0], q[1] - p[1]];
      const t = Math.min(1, Math.max(0, -(p[0] * x + p[1] * z) / (x * x + z * z + 1e-12)));
      least = Math.min(least, Math.sqrt((p[0] + x * t) ** 2 + (p[1] + z * t) ** 2));
    }
  }
  // it is outside if all of them are on one side of a line through it and one of them
  for (const p of points) {
    [left, right] = [false, false];
    for (const q of points) {
      const side = p[0] * q[1] - p[1] * q[0];
      if (side > 1e-9) left = true;
      if (side < -1e-9) right = true;
    }
    if (!left || !right) around = false;
  }
  return around ? 0 : least;
}

export class Life {
  readonly at: Float64Array;
  private was: Float64Array;
  private speed: Float64Array;
  private bent: Float64Array; // what its arms are doing, as a share of the length of each spring
  private light: Float64Array; // one over the mass
  private middle = new Float64Array(3);
  /** The ground under each point, as a plane: how high it is where the point was, and how it rises along x and z. */
  private under: Float64Array;
  time = 0;
  /** How open its wings are, from 0, on the ground, to 1. */
  aloft = 0;
  /** How far its legs are drawn up, from 0, when it stands, to 1. */
  drawn = 0;
  /** How much it walks, from 0 to 1, if it can also fly. */
  tread = 1;
  private wingbeat = 0;
  /** How far it leans over to its right, in radians, and how far its nose is above where it goes, as a slope. */
  bank = 0;
  trim: number;
  /** How far its nose is turned to its right of where it goes, in radians. */
  veer = 0;
  /** How steeply it means to go up, as a slope. */
  course = 0;
  private spins: readonly [number, number, number] = [0, 0, 0]; // how fast it turns as a whole
  private going = [0, 0, 0];
  private sails: boolean[];
  private full: number; // what its heaviest ring weighs
  /** The air that it is in, as it moves. */
  wind: [number, number, number] = [0, 0, 0];
  /** How fast its rhythm goes, against its usual one. */
  tempo = 1;
  private beat = 0;
  private up: [number, number, number];
  private parts: number;
  private alive: number; // how many numbers say where its living points are
  /** For each ring of hair: the ring it grows from, and where its points are as that one sees them. */
  private hair: { on: number; from: Float64Array }[];
  /** Which direction of its middle ring is up when it is born: right, up or along; and whether that way or the other. */
  private stands: { axis: number; way: number };

  /** What each ring has carried since `weigh` was called: how much, and where that was from the middle of its weight, along
   * the way it faces and across it. */
  private borne: Float64Array | null = null;
  /** How much of its strength is in its swimming, from 0 to 1. The arms of one that has many are free for other things in the rest. */
  drive = 1;
  private held = 0; // how much water its body holds
  /** What its back is turned towards: straight up, unless it leans. */
  upright: readonly [number, number, number] = [0, 1, 0];
  private middling = { x: 0, z: 0, facing: [1, 0] as Level };

  /** How it stood when it was set down: each point from the middle, its height over the ground, and which way it faced. */
  private stood: { from: Float64Array; facing: Level };

  constructor(readonly body: Body, place: readonly [number, number, number] = [0, 0, 0], facing = 0, private ground: Ground = LEVEL, aloft = false) {
    const { rings, afloat } = body;
    const points = (!aloft && body.perched) || body.points;
    this.aloft = this.drawn = Number(aloft);
    this.trim = body.trim;
    const own = new Set(body.wings.map(({ ring }) => ring));
    this.sails = rings.map((_, i) => own.has(i));
    this.parts = afloat ? PARTS.water : PARTS.land;
    this.alive = body.living * 12;
    this.hair = rings.slice(body.living).map((_, i) => rooted(body, body.living + i));
    this.at = new Float64Array(points.length);
    const [c, s] = [cos(facing), sin(facing)];
    let low = Infinity;
    for (let i = 1; i < points.length; i += 3) low = Math.min(low, points[i]!);
    // it is set down following the ground, so that no leg begins inside a hill
    const here = ground(place[0], place[2]);
    const rise = (x: number, z: number): number => (afloat || ground === LEVEL ? 0 : ground(place[0] + x, place[2] + z) - here);
    for (let i = 0; i < points.length; i += 3) {
      const [x, y, z] = [points[i]!, points[i + 1]!, points[i + 2]!];
      this.at[i] = place[0] + x * c + z * s;
      this.at[i + 1] = place[1] + y - (afloat ? 0 : low - 0.01) + rise(x * c + z * s, z * c - x * s);
      this.at[i + 2] = place[2] - x * s + z * c;
    }
    this.was = this.at.slice();
    this.under = new Float64Array(points.length);
    this.stands = { axis: 0, way: 1 };
    const ups = [0, 1, 2].map((axis) => this.across(axis)[1]);
    const axis = ups.reduce((best, v, i) => (Math.abs(v) > Math.abs(ups[best]!) ? i : best), 0);
    this.stands = { axis, way: ups[axis]! < 0 ? -1 : 1 };
    this.up = this.upward();
    const [mx, , mz] = this.centre();
    this.stood = { from: this.at.map((v, i) => v - (i % 3 === 0 ? mx! : i % 3 === 2 ? mz! : ground(this.at[i - 1]!, this.at[i + 1]!))), facing: this.facing() };
    this.speed = new Float64Array(points.length);
    this.bent = new Float64Array(body.springs.a.length);
    // an insect that flies is full of air where it is thick, as bees are
    const thick = body.sacs ? SACS : Infinity;
    const heavy = rings.slice(0, body.living).map((r) => Math.min(thick, r.w * r.h) * Math.sqrt(Math.min(thick, r.w * r.h)));
    const most = Math.max(...heavy);
    this.full = most;
    const least = (ring: number): number => (body.afloat ? 0.06 : this.sails[ring] ? 0.1 : 0.25); // wings are hollow
    this.light = Float64Array.from({ length: heavy.length * 4 }, (_, i) => 1 / Math.max(heavy[i >> 2]! / most, least(i >> 2)));
  }

  step(): void {
    if (this.ground !== LEVEL) this.feel();
    this.handle();
    if (this.borne) {
      const [x, , z] = this.weight();
      this.middling = { x, z, facing: this.facing() };
    }
    for (let i = 0; i < this.parts; i++) this.part(STEP / this.parts);
    this.calm();
    if (this.body.jets) this.jet();
    const { wings, afloat, balance } = this.body;
    const flies = wings.length > 0 && this.aloft > 0.5;
    if (flies) this.soar();
    else if (afloat) this.float();
    else if (balance > 0) this.right();
    if (flies || (wings.length && this.tread < 0.5)) this.braced(); // and as it stands still
    if (this.body.perched) this.hinged();
    this.carry();
  }

  private limits: { ring: number; to: number; was: number[][]; from: Float64Array[] }[] | null = null;
  /** A joint has an end to how far it goes. One that a hard landing forces past it is set back at once to how it was born,
   * ring by ring from its chest out. Without this a thin limb can turn inside out, and stay so. */
  private hinged(): void {
    const { at, speed } = this;
    const { rings, points, perched, living } = this.body;
    this.limits ??= rings.slice(0, living).flatMap((r, ring) => {
      const to = r.before >= 0 ? r.before : r.on;
      if (to < 0 || !perched) return [];
      const both = [points, perched];
      return [{ ring, to, was: both.map((p) => Life.against(p, ring, to)), from: both.map((p) => placed(p, ring, to)) }];
    });
    for (const { ring, to, was, from } of this.limits) {
      const is = Life.against(at, ring, to);
      const [open, shut] = was.map((w) => (is.reduce((n, v, i) => n + v * w[i]!, 0) - 1) / 2) as [number, number];
      if (Math.max(open, shut) > HINGED) continue;
      const born = from[open > shut ? 0 : 1]!;
      const [m, r, u, f] = seen(at, to);
      for (let i = 0; i < 12; i++) {
        const [d, p] = [i % 3, i - (i % 3)];
        const c = ring * 12 + i;
        at[c] = m[d]! + r[d]! * born[p]! + u[d]! * born[p + 1]! + f[d]! * born[p + 2]!;
        const o = to * 12 + d;
        speed[c] = (speed[o]! + speed[o + 3]! + speed[o + 6]! + speed[o + 9]!) / 4;
      }
    }
  }

  /** Hair goes with the ring it grows from. */
  private carry(): void {
    this.hair.forEach(({ on, from }, k) => {
      const [m, r, u, f] = seen(this.at, on);
      const c = this.alive + k * 12;
      for (let i = 0; i < 12; i++) {
        const [d, p] = [i % 3, i - (i % 3)];
        this.at[c + i] = m[d]! + r[d]! * from[p]! + u[d]! * from[p + 1]! + f[d]! * from[p + 2]!;
      }
    });
  }

  /** One with a sense of balance keeps its back up. It is turned about the middle of its weight, and by what it takes to
   * stop falling and no more: any other way, its feet would push it along without a muscle. */
  private right(): void {
    const { up, body } = this;
    const now = this.upward();
    const [x, y, z] = now;
    const [fx, fy, fz] = [0, 1, 2].map((k) => (now[k]! - up[k]!) / STEP) as [number, number, number];
    this.up = now;
    const [firm, still] = [FIRM * body.balance, STILL * body.balance];
    this.turned([(-z * firm - (y * fz - z * fy) * still) * STEP, -(z * fx - x * fz) * still * STEP, (x * firm - (x * fy - y * fx) * still) * STEP]);
  }

  /** In water, too, its back stays up, and it doesn't spin: its fins stop what turning there is in the whole of it, and
   * the air it carries brings it to where it leans. */
  private float(firm = FLOATS, calm = STEADY): void {
    const [x, y, z] = this.upward();
    const [ux, uy, uz] = this.upright;
    this.settled([y * uz - z * uy, z * ux - x * uz, x * uy - y * ux], firm, calm);
  }

  /** The tendons of a wing hold it in its plane, and leave it free to beat: what sways it back and forth dies away, or the
   * air would feed that until the wing broke, as it did with early aeroplanes. Its neck and its legs it holds still. What
   * they lose the trunk takes. */
  private braced(): void {
    const { at, speed, light, body } = this;
    const [mx, my, mz] = this.weight();
    const trunk = body.trunk * 4;
    const v = [0, 0, 0];
    for (let i = 0; i < trunk; i++) for (let k = 0; k < 3; k++) v[k]! += speed[i * 3 + k]! / trunk;
    const [ox, oy, oz] = this.spins;
    const taken = [0, 0, 0];
    let whole = 0;
    for (let i = 0; i < trunk; i++) whole += 1 / light[i]!;
    for (const { ring } of body.wings) {
      const c = ring * 12;
      const other = body.rings[ring]!.before * 12;
      const mean = (list: Float64Array, from: number, k: number): number => (list[from + k]! + list[from + 3 + k]! + list[from + 6 + k]! + list[from + 9 + k]!) / 4;
      const f = [0, 1, 2].map((k) => mean(at, c, k) - mean(at, other, k)) as [number, number, number];
      const r = [0, 1, 2].map((k) => at[c + k]! - at[c + 6 + k]!) as [number, number, number];
      let [nx, ny, nz] = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const n = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + 1e-12);
      [nx, ny, nz] = [nx * n, ny * n, nz * n];
      const [px, py, pz] = [mean(at, c, 0) - mx, mean(at, c, 1) - my, mean(at, c, 2) - mz];
      const [x, y, z] = [mean(speed, c, 0) - v[0]! - (oy * pz - oz * py), mean(speed, c, 1) - v[1]! - (oz * px - ox * pz), mean(speed, c, 2) - v[2]! - (ox * py - oy * px)];
      const beats = x * nx + y * ny + z * nz;
      const lost = [x - nx * beats, y - ny * beats, z - nz * beats].map((w) => w * BRACED);
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 12; i += 3) speed[c + i + k]! -= lost[k]!;
        taken[k]! += (lost[k]! * 4) / light[ring * 4]!;
      }
    }
    for (let i = trunk; i < this.alive / 3; i++) {
      if (this.sails[i >> 2]) continue;
      const [px, py, pz] = [at[i * 3]! - mx, at[i * 3 + 1]! - my, at[i * 3 + 2]! - mz];
      const turned = [oy * pz - oz * py, oz * px - ox * pz, ox * py - oy * px];
      for (let k = 0; k < 3; k++) {
        const lost = (speed[i * 3 + k]! - v[k]! - turned[k]!) * BRACED;
        speed[i * 3 + k]! -= lost;
        taken[k]! += lost / light[i]!;
      }
    }
    for (let i = 0; i < trunk; i++) for (let k = 0; k < 3; k++) speed[i * 3 + k]! += taken[k]! / whole;
  }

  /** Turned by so much, and its turning as a whole stopped at such a rate. */
  private settled([tx, ty, tz]: readonly [number, number, number], firm: number, calm: number): void {
    const { at, speed, light } = this;
    const [mx, my, mz] = this.weight();
    // how fast it turns as a whole, from how each part goes round the middle and how much that weighs
    let [l, m, n] = [0, 0, 0];
    let [a, b, c, d, e, f] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < this.alive; i += 3) {
      const w = 1 / light[i / 3]!;
      const [x, y, z] = [at[i]! - mx, at[i + 1]! - my, at[i + 2]! - mz];
      const [vx, vy, vz] = [speed[i]!, speed[i + 1]!, speed[i + 2]!];
      [l, m, n] = [l + w * (y * vz - z * vy), m + w * (z * vx - x * vz), n + w * (x * vy - y * vx)];
      [a, b, c] = [a + w * (y * y + z * z), b + w * (x * x + z * z), c + w * (x * x + y * y)];
      [d, e, f] = [d - w * x * y, e - w * x * z, f - w * y * z];
    }
    const [p, q, r] = [b * c - f * f, e * f - d * c, d * f - b * e];
    const whole = a * p + d * q + e * r + 1e-12;
    const [ox, oy, oz] = [(p * l + q * m + r * n) / whole, (q * l + (a * c - e * e) * m + (d * e - a * f) * n) / whole, (r * l + (d * e - a * f) * m + (a * b - d * d) * n) / whole];
    const [still, back] = [calm * STEP, firm * STEP];
    this.spins = [ox * (1 - still), oy * (1 - still), oz * (1 - still)];
    this.turned([tx * back - ox * still, ty * back - oy * still, tz * back - oz * still]);
  }

  /** Its tail does in the air what the feathers of an arrow do: the nose comes round to where it is going, and a little above
   * that, by its trim. The slower it goes, the less it can do. Leaning to one side, it turns. */
  private soar(): void {
    const { body, going, bank, wind } = this;
    const now = this.velocity();
    const slow = Math.min(1, STEP * 4);
    for (let k = 0; k < 3; k++) going[k]! += (now[k]! - wind[k]! - going[k]!) * slow;
    if (body.rises) return this.float(HANGS, HELD);
    const last = (body.trunk - 1) * 12;
    const { at } = this;
    const unit = ([x, y, z]: Place): Place => {
      const n = Math.sqrt(x * x + y * y + z * z) + 1e-9;
      return [x / n, y / n, z / n];
    };
    const nose = unit([0, 1, 2].map((k) => at[k]! + at[6 + k]! - at[last + k]! - at[last + 6 + k]!) as unknown as Place);
    const swift = Math.sqrt(going[0]! ** 2 + going[1]! ** 2 + going[2]! ** 2);
    const level = Math.sqrt(going[0]! ** 2 + going[2]! ** 2);
    // where it goes, seen from above, or where it looks while it is too slow to tell
    const [tx, , tz] = level > 0.6 ? unit([going[0]!, 0, going[2]!]) : unit([nose[0], 0, nose[2]]);
    const [vc, vs] = [cos(this.veer), sin(this.veer)];
    const [hx, hz] = [tx * vc - tz * vs, tz * vc + tx * vs];
    const path = Math.max(-DIVES, Math.min(DIVES, going[1]! / (level + 0.6))) * (1 - HOLDS) + this.course * HOLDS;
    const up = path + this.trim; // as a slope
    const n = unit([hx, up, hz]);
    // straight up from that line, then leant over
    const flat: Place = [-hz, 0, hx]; // to its right
    const top: Place = [n[1] * flat[2] - 0, n[2] * flat[0] - n[0] * flat[2], -n[1] * flat[0]];
    const [c, s] = [cos(bank), sin(bank)];
    const u: Place = [-top[0] * c + flat[0] * s, -top[1] * c + flat[1] * s, -top[2] * c + flat[2] * s];
    const [x, y, z] = this.upward();
    const much = Math.min(1, 0.3 + swift / 4);
    this.settled([
      y * u[2] - z * u[1] + nose[1] * n[2] - nose[2] * n[1],
      z * u[0] - x * u[2] + nose[2] * n[0] - nose[0] * n[2],
      x * u[1] - y * u[0] + nose[0] * n[1] - nose[1] * n[0],
    ], TAIL * much, STEADY);
  }

  /** Turned about the middle of its weight, by so many radians a second more. */
  private turned([ax, ay, az]: readonly [number, number, number]): void {
    const { at, speed } = this;
    const [mx, my, mz] = this.weight();
    for (let i = 0; i < this.alive; i += 3) {
      const [px, py, pz] = [at[i]! - mx, at[i + 1]! - my, at[i + 2]! - mz];
      speed[i] = speed[i]! + ay * pz - az * py;
      speed[i + 1] = speed[i + 1]! + az * px - ax * pz;
      speed[i + 2] = speed[i + 2]! + ax * py - ay * px;
    }
  }

  /** Squids, octopuses and nautiluses fill their body with water, and squeeze it out past their arms: they shoot off the other way.
   * The faster it leaves, the harder it pushes, so that filling up again slowly costs little of what was won. */
  private jet(): void {
    const { at, speed, body } = this;
    const last = (body.trunk - 1) * 12;
    const middle = (c: number, k: number): number => (at[c + k]! + at[c + 3 + k]! + at[c + 6 + k]! + at[c + 9 + k]!) / 4;
    const [x, y, z] = [0, 1, 2].map((k) => middle(last, k) - middle(0, k)) as [number, number, number];
    const across = (c: number): number => Math.sqrt((at[c]! - at[c + 6]!) ** 2 + (at[c + 1]! - at[c + 7]!) ** 2 + (at[c + 2]! - at[c + 8]!) ** 2);
    let holds = 0;
    for (let c = 0; c <= last; c += 12) holds += across(c) * across(c + 3);
    const gone = this.held > 0 ? (this.held - holds) / this.held / STEP : 0;
    this.held = holds;
    if (gone <= 0) return;
    const push = (JET * gone * gone * STEP) / Math.sqrt(x * x + y * y + z * z + 1e-12);
    for (let i = 0; i < body.trunk * 12; i += 3) {
      speed[i]! += x * push;
      speed[i + 1]! += y * push;
      speed[i + 2]! += z * push;
    }
  }

  /** Its arms trail behind it, side by side, as long as it swims. When it rests, they open, and each feels about by itself:
   * for a while one moves and another is still. */
  private handle(): void {
    const { bent, body, drive, time } = this;
    const awake = Math.min(1, time / WAKING);
    const free = awake * (1 - drive);
    const swims = awake * drive;
    for (const { spring, arm, along, out, side, trail } of body.arms) {
      const own = arm * 2.399; // no two alike
      const busy = Math.max(0, sin(time * (0.5 + 0.07 * (arm % 5)) + own)) * free * REACH;
      const wave = time * (1.5 + 0.23 * (arm % 3)) + own * 1.7 - along * 2.4;
      const feels = busy * (out * (sin(wave) - 0.35) + side * sin(wave * 0.77 + own));
      bent[spring] = trail * swims + Math.max(-MOST, Math.min(MOST, feels));
    }
  }

  /** Pull some of its rings upwards, by so many metres a second. */
  lift(rings: readonly number[], much: number): void {
    for (const r of rings) for (let i = r * 12 + 1; i < r * 12 + 12; i += 3) this.speed[i] = this.speed[i]! + much;
  }

  /** A push along the ground, in metres a second. */
  push(x: number, z: number): void {
    for (let i = 0; i < this.speed.length; i += 3) {
      this.speed[i] = this.speed[i]! + x;
      this.speed[i + 2] = this.speed[i + 2]! + z;
    }
  }

  /** The ground is looked at once a step, which is often enough for something so slow. */
  private feel(): void {
    const { at, under, ground } = this;
    for (let i = 0; i < this.alive; i += 3) {
      const [x, z] = [at[i]!, at[i + 2]!];
      const h = ground(x, z);
      const [gx, gz] = [(ground(x + BESIDE, z) - h) / BESIDE, (ground(x, z + BESIDE) - h) / BESIDE];
      under[i] = h - gx * x - gz * z;
      under[i + 1] = gx;
      under[i + 2] = gz;
    }
  }

  /** Flesh is not a perfect spring: what quivers in it dies away. Without this, thin fins would gain strength from nothing. */
  private calm(): void {
    const { at, speed, light, body } = this;
    const { a, b } = body.springs;
    for (let k = 0; k < a.length; k++) {
      const p = light[a[k]!]!;
      const q = light[b[k]!]!;
      const i = a[k]! * 3;
      const j = b[k]! * 3;
      const x = at[j]! - at[i]!;
      const y = at[j + 1]! - at[i + 1]!;
      const z = at[j + 2]! - at[i + 2]!;
      const apart = (speed[j]! - speed[i]!) * x + (speed[j + 1]! - speed[i + 1]!) * y + (speed[j + 2]! - speed[i + 2]!) * z;
      const less = (CALM * apart) / ((p + q) * (x * x + y * y + z * z + 1e-12));
      speed[i] = speed[i]! + x * less * p;
      speed[i + 1] = speed[i + 1]! + y * less * p;
      speed[i + 2] = speed[i + 2]! + z * less * p;
      speed[j] = speed[j]! - x * less * q;
      speed[j + 1] = speed[j + 1]! - y * less * q;
      speed[j + 2] = speed[j + 2]! - z * less * q;
    }
  }

  private part(h: number): void {
    const stiff = 1 / (h * h);
    const { at, was, speed, light, body } = this;
    const { springs, afloat, pace, bed } = body;
    const n = this.alive;
    this.time += h;
    const heavy = !afloat ? (bed ? SUNK : WEIGHT) : body.rises ? SINKS : 0;
    if (heavy) for (let i = 1; i < n; i += 3) speed[i]! -= heavy * h;
    if (body.wings.length) this.air(h);
    else this.water(afloat || bed ? 1 : AIR, h);
    for (let i = 0; i < n; i++) {
      was[i] = at[i]!;
      at[i]! += speed[i]! * h;
    }
    // the muscles
    const awake = Math.min(1, this.time / WAKING) * this.drive;
    this.beat += h * this.tempo;
    const angle = this.beat * pace * 6.283185307179586;
    const [c1, s1] = [cos(angle) * awake, sin(angle) * awake];
    const [c2, s2] = [cos(2 * angle) * awake, sin(2 * angle) * awake];
    const { a, b, rest, soft, beat, shut, wing } = springs;
    const { bent, aloft, tread } = this;
    const flies = body.wings.length > 0;
    this.wingbeat += h * body.flap * this.tempo * 6.283185307179586;
    const beats = aloft * this.drive;
    const [d1, e1] = [cos(this.wingbeat) * beats, sin(this.wingbeat) * beats];
    const [d2, e2] = [cos(2 * this.wingbeat) * beats, sin(2 * this.wingbeat) * beats];
    const walks = flies ? tread * (1 - aloft) * (this.drive > 0 ? 1 / Math.max(this.drive, 0.01) : 0) : 1;
    const many = a.length;
    for (let k = 0; k < many; k++) {
      const m = k * 4;
      const p = light[a[k]!]!;
      const q = light[b[k]!]!;
      const i = a[k]! * 3;
      const j = b[k]! * 3;
      const x = at[j]! - at[i]!;
      const y = at[j + 1]! - at[i + 1]!;
      const z = at[j + 2]! - at[i + 2]!;
      const long = Math.sqrt(x * x + y * y + z * z) + 1e-9;
      const own = flies ? shut[k]! + (rest[k]! - shut[k]!) * (wing[k] ? aloft : this.drawn) : rest[k]!;
      const moved = wing[k] === 1 ? beat[m]! * d1 + beat[m + 1]! * e1 + beat[m + 2]! * d2 + beat[m + 3]! * e2 : (beat[m]! * c1 + beat[m + 1]! * s1 + beat[m + 2]! * c2 + beat[m + 3]! * s2) * walks;
      const wanted = own * (1 + moved + bent[k]!);
      const pull = (long - wanted) / ((p + q + soft[k]! * stiff) * long);
      at[i] = at[i]! + x * pull * p;
      at[i + 1] = at[i + 1]! + y * pull * p;
      at[i + 2] = at[i + 2]! + z * pull * p;
      at[j] = at[j]! - x * pull * q;
      at[j + 1] = at[j + 1]! - y * pull * q;
      at[j + 2] = at[j + 2]! - z * pull * q;
    }
    if (!afloat || this.ground !== LEVEL) this.hold();
    for (let i = 0; i < n; i++) speed[i] = (at[i]! - was[i]!) / h;
  }

  /** The ground holds what presses on it, and lets slide what is pushed harder than it presses. */
  private hold(): void {
    const { at, was, under, body, borne, light, middling } = this;
    // a wing that opens into a hill is eased out of it, and not thrown
    const most = body.wings.length ? EASED : Infinity;
    for (let i = 0; i < this.alive; i += 3) {
      const [gx, gz] = [under[i + 1]!, under[i + 2]!];
      const up = 1 / Math.sqrt(1 + gx * gx + gz * gz);
      const sole = 0.012 + 0.25 * Math.min(body.rings[(i / 12) | 0]!.h, 0.05);
      const sunk = (under[i]! + gx * at[i]! + gz * at[i + 2]! - at[i + 1]!) * up + sole;
      if (sunk <= 0) continue;
      const deep = Math.min(sunk, most);
      if (borne) {
        const much = deep / light[i / 3]!;
        const [dx, dz] = [at[i]! - middling.x, at[i + 2]! - middling.z];
        const [fx, fz] = middling.facing;
        const ring = Math.floor(i / 12) * 3;
        borne[ring]! += much;
        borne[ring + 1]! += much * (dx * fx + dz * fz);
        borne[ring + 2]! += much * (dz * fx - dx * fz);
      }
      const [nx, nz] = [-gx * up, -gz * up];
      at[i]! += nx * deep;
      at[i + 1]! += up * deep;
      at[i + 2]! += nz * deep;
      let [x, y, z] = [at[i]! - was[i]!, at[i + 1]! - was[i + 1]!, at[i + 2]! - was[i + 2]!];
      const off = x * nx + y * up + z * nz;
      [x, y, z] = [x - nx * off, y - up * off, z - nz * off];
      if (body.scales && i < body.trunk * 12) {
        const c = Math.floor(i / 12) * 12;
        const [p, q] = c ? [c - 12, c] : [c, c + 12];
        const k = i - c;
        const [fx, fy, fz] = [at[p + k]! - at[q + k]!, at[p + k + 1]! - at[q + k + 1]!, at[p + k + 2]! - at[q + k + 2]!];
        const along = (x * fx + y * fy + z * fz) / (fx * fx + fy * fy + fz * fz + 1e-12);
        const [ax, ay, az] = [fx * along, fy * along, fz * along];
        [x, y, z] = [x - ax, y - ay, z - az];
        const less = Math.min(1, (GLIDE * deep) / Math.sqrt(ax * ax + ay * ay + az * az + 1e-18));
        at[i]! -= ax * less;
        at[i + 1]! -= ay * less;
        at[i + 2]! -= az * less;
      }
      const slid = Math.sqrt(x * x + y * y + z * z);
      const held = slid > 0 ? Math.min(1, (GRIP * deep) / slid) : 0;
      at[i]! -= x * held;
      at[i + 1]! -= y * held;
      at[i + 2]! -= z * held;
    }
  }

  /** Water resists a part moved broadside far more than one moved along itself, and a fast stroke more than a slow one:
   * that is all swimming needs. */
  private water(thick: number, span: number): void {
    const { at, speed, body } = this;
    const { rings } = body;
    for (let r = 0; r < body.living; r++) {
      const { w, h, before } = rings[r]!;
      const c = r * 12;
      const other = (before >= 0 ? before : r + 1) * 12;
      const sign = before >= 0 ? 1 : -1;
      let [fx, fy, fz] = [0, 0, 0];
      let [vx, vy, vz] = [0, 0, 0];
      for (let i = 0; i < 12; i += 3) {
        fx += at[c + i]! - at[other + i]!;
        fy += at[c + i + 1]! - at[other + i + 1]!;
        fz += at[c + i + 2]! - at[other + i + 2]!;
        vx += speed[c + i]! / 4;
        vy += speed[c + i + 1]! / 4;
        vz += speed[c + i + 2]! / 4;
      }
      const f = sign / Math.sqrt(fx * fx + fy * fy + fz * fz + 1e-12);
      [fx, fy, fz] = [fx * f, fy * f, fz * f];
      let [ux, uy, uz] = [at[c + 3]! - at[c + 9]!, at[c + 4]! - at[c + 10]!, at[c + 5]! - at[c + 11]!];
      // the three directions have to be square to each other, or slowing one would speed up another: evolution finds that
      const slant = ux * fx + uy * fy + uz * fz;
      [ux, uy, uz] = [ux - fx * slant, uy - fy * slant, uz - fz * slant];
      const u = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz + 1e-12);
      [ux, uy, uz] = [ux * u, uy * u, uz * u];
      const [rx, ry, rz] = [fy * uz - fz * uy, fz * ux - fx * uz, fx * uy - fy * ux];
      const [along, up, right] = [vx * fx + vy * fy + vz * fz, vx * ux + vy * uy + vz * uz, vx * rx + vy * ry + vz * rz];
      const lost = (v: number, k: number): number => {
        const d = span * thick * k * (0.2 + 2.6 * Math.abs(v));
        return (-v * d) / (1 + d);
      };
      // what a part shows to the water, against what it weighs
      const [a, b, d] = [lost(along, 0.08 / Math.sqrt(w * h)), lost(up, 1 / h), lost(right, 1 / w)];
      const [x, y, z] = [fx * a + ux * b + rx * d, fy * a + uy * b + ry * d, fz * a + uz * b + rz * d];
      for (let i = 0; i < 12; i += 3) {
        speed[c + i]! += x;
        speed[c + i + 1]! += y;
        speed[c + i + 2]! += z;
      }
    }
  }

  /** What the air does to a wing: it pushes square to it, the harder the faster it goes and the more it meets it (3.4 times the
   * sine of that angle, as measured on the wings of flies by Dickinson and others, 1999); and while that angle is small it
   * also draws it forward, by its rounded edge. The rest of the body only slows it. */
  private air(span: number): void {
    const { at, speed, light, body, full, wind } = this;
    const { rings, wings } = body;
    for (let i = 0; i < this.alive; i += 3) {
      const o = rings[(i / 12) | 0]!;
      const [x, y, z] = [speed[i]! - wind[0], speed[i + 1]! - wind[1], speed[i + 2]! - wind[2]];
      const d = (span * 0.5 * DENSE * SLIPS * o.w * o.h * Math.sqrt(x * x + y * y + z * z) * light[i / 3]!) / full;
      const k = d / (1 + d);
      speed[i]! -= x * k;
      speed[i + 1]! -= y * k;
      speed[i + 2]! -= z * k;
    }
    for (const { ring, area } of wings) {
      const c = ring * 12;
      const other = rings[ring]!.before * 12;
      const mean = (list: Float64Array, from: number, k: number): number => (list[from + k]! + list[from + 3 + k]! + list[from + 6 + k]! + list[from + 9 + k]!) / 4;
      const [fx, fy, fz] = [0, 1, 2].map((k) => mean(at, c, k) - mean(at, other, k)) as [number, number, number];
      const ff = fx * fx + fy * fy + fz * fz + 1e-12;
      // the edge that leads is ahead: across the ring, square to the length of the wing
      let [cx, cy, cz] = [at[c]! - at[c + 6]!, at[c + 1]! - at[c + 7]!, at[c + 2]! - at[c + 8]!];
      const along = (cx * fx + cy * fy + cz * fz) / ff;
      [cx, cy, cz] = [cx - fx * along, cy - fy * along, cz - fz * along];
      const n = 1 / Math.sqrt(cx * cx + cy * cy + cz * cz + 1e-12);
      [cx, cy, cz] = [cx * n, cy * n, cz * n];
      const f = 1 / Math.sqrt(ff);
      const [nx, ny, nz] = [(cy * fz - cz * fy) * f, (cz * fx - cx * fz) * f, (cx * fy - cy * fx) * f];
      const [vx, vy, vz] = [0, 1, 2].map((k) => mean(speed, c, k) - wind[k]!) as [number, number, number];
      const [ahead, through] = [vx * cx + vy * cy + vz * cz, vx * nx + vy * ny + vz * nz];
      const v = Math.sqrt(ahead * ahead + through * through) + 1e-9;
      const much = (span * 0.5 * DENSE * area * light[ring * 4]!) / (4 * full);
      const d = much * v;
      const sine = through / v;
      const push = (-through * d * LIFTS) / (1 + d * LIFTS);
      // either edge may lead
      const drawn = Math.max(0, 1 - (sine * sine) / (STALLS * STALLS)) * EDGE * LIFTS * sine * sine * v * d;
      const way = ahead < 0 ? -1 : 1;
      const on = (-ahead * d * RUBS) / (1 + d * RUBS) + way * Math.min(drawn, Math.abs(push));
      // it also resists being turned about its length: one edge then meets more air than the other
      const turns = ((speed[c]! - speed[c + 6]!) * nx + (speed[c + 1]! - speed[c + 7]!) * ny + (speed[c + 2]! - speed[c + 8]!) * nz) / 2;
      const less = (-turns * d * LIFTS) / (1 + d * LIFTS);
      for (let i = 0; i < 12; i += 3) {
        const square = push + (i === 0 ? less : i === 6 ? -less : 0);
        speed[c + i]! += nx * square + cx * on;
        speed[c + i + 1]! += ny * square + cy * on;
        speed[c + i + 2]! += nz * square + cz * on;
      }
    }
  }

  /** How fast it goes, all of it. */
  velocity(): [number, number, number] {
    const { speed, light } = this;
    let [x, y, z, whole] = [0, 0, 0, 0];
    for (let i = 0; i < this.alive; i += 3) {
      const m = 1 / light[i / 3]!;
      [x, y, z, whole] = [x + speed[i]! * m, y + speed[i + 1]! * m, z + speed[i + 2]! * m, whole + m];
    }
    return [x / whole, y / whole, z / whole];
  }

  /** What a leap off the ground gives it, in metres a second. */
  leap(x: number, y: number, z: number): void {
    for (let i = 0; i < this.speed.length; i += 3) {
      this.speed[i]! += x;
      this.speed[i + 1]! += y;
      this.speed[i + 2]! += z;
    }
  }

  /** The middle of its weight. */
  weight(): [number, number, number] {
    const { at, light } = this;
    let [x, y, z, whole] = [0, 0, 0, 0];
    for (let i = 0; i < this.alive; i += 3) {
      const m = 1 / light[i / 3]!;
      [x, y, z, whole] = [x + at[i]! * m, y + at[i + 1]! * m, z + at[i + 2]! * m, whole + m];
    }
    return [x / whole, y / whole, z / whole];
  }

  /** Watch from now on what its feet carry. */
  weigh(): void {
    this.borne = new Float64Array(this.body.rings.length * 3);
  }

  /** How far outside its feet the middle of its weight has been, in metres: 0 for one that stands by itself, on however
   * many. A sense of balance would hold up any other as well, by magic. Each foot counts where it was on average, so that a
   * stride is judged as a whole: to walk is to fall and to catch oneself. */
  toppling(): number {
    const { borne } = this;
    if (!borne) return 0;
    let whole = 0;
    for (let i = 0; i < borne.length; i += 3) whole += borne[i]!;
    const feet: Level[] = [];
    for (let i = 0; i < borne.length; i += 3) if (borne[i]! > BEARS * whole) feet.push([borne[i + 1]! / borne[i]!, borne[i + 2]! / borne[i]!]);
    return outside(feet);
  }

  /** How nearly the end of its trunk away from its mouth goes first on this way, from 1: straight, to -1: the mouth does. */
  leads(way: number[]): number {
    const { at, body: { trunk } } = this;
    const last = (trunk - 1) * 12;
    const line = [0, 1, 2].map((k) => at[last + k]! + at[last + 6 + k]! - at[k]! - at[6 + k]!);
    const long = (v: number[]): number => Math.sqrt(v.reduce((s, x) => s + x * x, 1e-12));
    return line.reduce((s, v, k) => s + v * way[k]!, 0) / long(line) / long(way);
  }

  /** How far the ends of its arms are from the line of its body, against how long the body is. */
  spread(): number {
    const { at, body: { rings, trunk, arms } } = this;
    const own = new Set(arms.map((a) => a.arm));
    const middle = (r: number): number[] => [0, 1, 2].map((k) => (at[r * 12 + k]! + at[r * 12 + 6 + k]!) / 2);
    const [front, back] = [middle(0), middle(trunk - 1)];
    const way = front.map((v, k) => v - back[k]!);
    const long = Math.sqrt(way[0]! ** 2 + way[1]! ** 2 + way[2]! ** 2) + 1e-9;
    let [sum, many] = [0, 0];
    for (const [r, { limb }] of rings.entries()) {
      if (!own.has(limb) || rings[r + 1]?.limb === limb) continue;
      const d = middle(r).map((v, k) => v - front[k]!);
      const on = d.reduce((s, v, k) => s + v * way[k]!, 0) / long;
      sum += Math.sqrt(Math.max(0, d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2 - on * on));
      many++;
    }
    return many ? sum / many / long : 0;
  }

  /** Whether a ring is on the ground. */
  down(ring: number): boolean {
    for (let i = ring * 12; i < ring * 12 + 12; i += 3) if (this.at[i + 1]! - this.ground(this.at[i]!, this.at[i + 2]!) < TOUCHES) return true;
    return false;
  }

  /** Where the trunk is. */
  centre(): Float64Array {
    const { at, middle, body } = this;
    middle.fill(0);
    const n = body.trunk * 12;
    for (let i = 0; i < n; i++) middle[i % 3]! += (at[i]! * 3) / n;
    return middle;
  }

  /** One direction of the middle ring of the trunk: right, up or along. */
  private across(axis: number): [number, number, number] {
    const mid = this.body.trunk >> 1;
    const [a, b] = [mid * 12 + axis * 3, mid * 12 + axis * 3 + 6];
    // from the middle of a ring to that of the next: one is wider than the other, so that no edge shows it
    const along = (k: number): number => [0, 3, 6, 9].reduce((sum, c) => sum + this.at[mid * 12 + c + k]! - this.at[(mid - 1) * 12 + c + k]!, 0);
    const [x, y, z] = [0, 1, 2].map((k) => (axis === 2 ? along(k) : this.at[a + k]! - this.at[b + k]!)) as [number, number, number];
    const n = Math.sqrt(x * x + y * y + z * z) + 1e-9;
    return [x / n, y / n, z / n];
  }

  /** Where what was its top when it was born points now. */
  upward(): [number, number, number] {
    const { axis, way } = this.stands;
    return this.across(axis).map((v) => v * way) as [number, number, number];
  }

  /** A level direction [x, z] that turns with its body: along it, or across it if it was born standing on end. */
  facing(): Level {
    const [x, , z] = this.across(this.stands.axis === 2 ? 0 : 2);
    const n = Math.sqrt(x * x + z * z) + 1e-9;
    return [x / n, z / n];
  }

  /** How far the most stretched of its springs is from its length at rest, as a share of it. */
  strain(): number {
    const { a, b, rest, shut, wing } = this.body.springs;
    let most = 0;
    for (let k = 0; k < a.length; k++) {
      const [i, j] = [a[k]! * 3, b[k]! * 3];
      const long = Math.sqrt((this.at[j]! - this.at[i]!) ** 2 + (this.at[j + 1]! - this.at[i + 1]!) ** 2 + (this.at[j + 2]! - this.at[i + 2]!) ** 2);
      const own = this.body.perched ? shut[k]! + (rest[k]! - shut[k]!) * (wing[k] ? this.aloft : this.drawn) : rest[k]!;
      most = Math.max(most, Math.abs(long - own) / (own + 0.02));
    }
    return most;
  }

  /** The three directions of a ring. */
  private static frame(p: ArrayLike<number>, ring: number): number[] {
    const c = ring * 12;
    const x = [0, 1, 2].map((k) => p[c + k]! - p[c + 6 + k]!);
    const y = [0, 1, 2].map((k) => p[c + 3 + k]! - p[c + 9 + k]!);
    const n = Math.sqrt(x[0]! * x[0]! + x[1]! * x[1]! + x[2]! * x[2]!) + 1e-12;
    const [a, b, d] = [x[0]! / n, x[1]! / n, x[2]! / n];
    const slant = a * y[0]! + b * y[1]! + d * y[2]!;
    const [e, f, g] = [y[0]! - a * slant, y[1]! - b * slant, y[2]! - d * slant];
    const m = Math.sqrt(e * e + f * f + g * g) + 1e-12;
    const [q, r, s] = [e / m, f / m, g / m];
    return [a, b, d, q, r, s, b * s - d * r, d * q - a * s, a * r - b * q];
  }

  private static against(p: ArrayLike<number>, ring: number, other: number): number[] {
    const [a, b] = [Life.frame(p, other), Life.frame(p, ring)];
    return [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3]! * b[j * 3]! + a[i * 3 + 1]! * b[j * 3 + 1]! + a[i * 3 + 2]! * b[j * 3 + 2]!));
  }

  private straight: number[][][] | null = null;
  /** How straight its most bent or twisted joint is, against how it was born: 1 as it was, less than -0.3 folded over. */
  worst = 0;
  folded(): number {
    const { rings, points, perched } = this.body;
    const from = (r: number): number => (rings[r]!.before >= 0 ? rings[r]!.before : rings[r]!.on);
    // one that flies has two ways to be straight, and may be on its way from one to the other
    this.straight ??= rings.map((_, r) => (from(r) < 0 ? [] : (perched ? [points, perched] : [points]).map((p) => Life.against(p, r, from(r)))));
    let least = 1;
    for (const [r, was] of this.straight.entries()) if (was.length) {
      const is = Life.against(this.at, r, from(r));
      const now = Math.max(...was.map((w) => (is.reduce((n, v, i) => n + v * w[i]!, 0) - 1) / 2));
      if (now < least) [least, this.worst] = [now, r];
    }
    return least;
  }

  /** A knock, and time to settle with every muscle asleep: whether it comes to rest. A body that does not would move by a
   * fault of the arithmetic and not by its own strength, and evolution would find it. */
  static restful(body: Body): boolean {
    const life = new Life({ ...body, afloat: true, rises: false, jets: false, arms: [], springs: { ...body.springs, beat: new Float64Array(body.springs.beat.length) } }, [0, KNOCKED, 0]);
    for (let i = 0; i < life.speed.length; i++) life.speed[i] = 0.06 * sin(i * i * 0.7 + i);
    for (let i = 0; i < 70; i++) life.step();
    return life.strain() < 0.006;
  }

  /** Moved whole, on the level unless it swims. For whoever looks after it, as turning is. */
  shift(x: number, z: number, y = 0): void {
    for (let i = 0; i < this.at.length; i += 3) {
      this.at[i]! += x;
      this.at[i + 1]! += y;
      this.at[i + 2]! += z;
    }
  }

  /** Held up for a moment, as one helps a beetle that lies on its back. */
  raise(speed: number): void {
    for (let i = 1; i < this.speed.length; i += 3) this.speed[i] = speed;
  }

  /** Drawn some of the way back to how it first stood, where it is and facing as it does: soft limbs can fold the wrong
   * way in a fall, and no muscle of theirs would unfold them. */
  mend(share: number): void {
    const { at, speed, ground } = this;
    const [mx, , mz] = this.centre();
    const { from, facing } = this.stood;
    const [fx, fz] = this.facing();
    const [c, s] = [facing[0] * fx + facing[1] * fz, facing[0] * fz - facing[1] * fx];
    for (let i = 0; i < at.length; i += 3) {
      const x = mx! + from[i]! * c - from[i + 2]! * s;
      const z = mz! + from[i]! * s + from[i + 2]! * c;
      const to = [x, ground(x, z) + from[i + 1]!, z];
      for (let k = 0; k < 3; k++) {
        at[i + k]! += (to[k]! - at[i + k]!) * share;
        speed[i + k]! *= 1 - share;
      }
    }
  }

  /** Turned whole about its middle, by a small angle. For whoever looks after it: it cannot do this itself. */
  turnBy(axis: readonly [number, number, number], angle: number): void {
    const [mx, my, mz] = this.centre();
    const [x, y, z] = axis;
    const [c, s] = [cos(angle), sin(angle)];
    for (const [list, a, b, d] of [[this.at, mx!, my!, mz!], [this.speed, 0, 0, 0]] as const)
      for (let i = 0; i < list.length; i += 3) {
        const [px, py, pz] = [list[i]! - a, list[i + 1]! - b, list[i + 2]! - d];
        const dot = (x * px + y * py + z * pz) * (1 - c);
        list[i] = a + px * c + (y * pz - z * py) * s + x * dot;
        list[i + 1] = b + py * c + (z * px - x * pz) * s + y * dot;
        list[i + 2] = d + pz * c + (x * py - y * px) * s + z * dot;
      }
  }
}
