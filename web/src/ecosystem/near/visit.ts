// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Being there: the island lived again from a moment on, as slowly as one likes. The laws only know steps; between two of
// them everyone moves smoothly, so what is shown is a little behind what is known. Nothing here draws.
import type { Animal, Ecosystem, Event, Kind, Moment, Mood } from '../ecosystem';
import { clamp } from '../genes';
import type { Thinking } from '../mind';

export type Seen = {
  animal: Animal; mood: Mood; about: number;
  x: number; y: number; hx: number; hy: number; // where it is and which way it faces
  phase: number; effort: number; bow: number; // see Figure in herd.ts
  grown: number; // from 0 to 1: the young are smaller
  fallen: number; // steps since it died, or -1
  gone: number; // the part of it that was eaten, from 0 to 1
  sunk: number; // how far the ground has taken it back, from 0 to 1
  up: number; // how far off the ground, in a leap
};
type Stand = { animal: Animal; x: number; y: number; hx: number; hy: number; mood: Mood; about: number };
type Step = { tick: number; where: Map<number, Stand>; events: Event[]; thoughts: ReadonlyMap<number, Thinking> };
type Manner = { phase: number; effort: number; bow: number; nearX: number; nearY: number }; // the last two: how far it has gone to its prey, to eat

/** How long an animal is, in metres. */
export const lengthOf = (m: number, grown: number): number => 1.25 * Math.cbrt(m) * (0.36 + 0.64 * grown);
const [LIES, SINKS] = [25, 35]; // steps a body stays to be seen, or stays after the meal, and in which the ground takes it back
const BITES = 0.45; // how near a hunter comes to its prey to eat, against its own length
const GROWS = 70;
const NOD: Record<Mood, number> = { graze: 0.5, feed: 0.55, wander: 0, herd: 0, flee: -0.12, hunt: 0.1, rest: 0.12 };
const KEEPS = 40; // steps between two moments that are kept
const LIMP = 0.3; // how far a wounded one goes down as it walks, in radians: much more, and a low one has its head in the ground
const BEATS = 2; // at most, in one step

const stand = (animal: Animal): Stand => ({ animal, x: animal.x, y: animal.y, hx: animal.hx, hy: animal.hy, mood: animal.mood, about: animal.about });
/** Smoothly through b and c, coming from a and going to d. */
const through = (a: number, b: number, c: number, d: number, t: number): number => {
  const [m, n] = [(c - a) / 2, (d - b) / 2];
  return ((2 * (b - c) + m + n) * t + (3 * (c - b) - 2 * m - n)) * t * t + m * t + b;
};
const toward = (from: number, to: number, share: number): number => from + (to - from) * share;

export class Visit {
  private steps: Step[] = [];
  private part = 0;
  private manners = new Map<number, Manner>();
  private fallen = new Map<number, { stand: Stand; at: number; by: number; taken: number; meal: number }>();
  readonly seen = new Map<number, Seen>();
  /** Those there have been since one came, also of those who only lie there now. */
  readonly kinds = new Map<number, Kind>();
  private wanted: number;
  /** What happens in the step that is being shown. */
  events: Event[] = [];

  /** `stride` says how far an animal goes in one beat of its rhythm. `keep` is given a moment now and then, so that
   * going back a little is quick. */
  constructor(readonly island: Ecosystem, tick: number, private stride: (a: Animal, kinds: ReadonlyMap<number, Kind>) => number, private keep: (m: Moment) => void = () => undefined) {
    this.wanted = Math.max(tick, island.tick + 1);
    island.thoughts = new Map();
  }

  /** Lives on towards the moment that was asked for, for so many milliseconds at most. Whether it is there. */
  arrive(clock: () => number, most: number): boolean {
    const until = clock() + most;
    while (this.island.tick < this.wanted + 2) {
      this.step();
      if (this.island.tick >= this.wanted - 1) this.note();
      else if (this.island.tick === this.wanted - KEEPS * 2) this.keep(this.island.save());
      if (clock() > until) break;
    }
    if (this.steps.length < 4) return false;
    if (!this.seen.size) this.show(0);
    return true;
  }

  get tick(): number {
    return (this.steps[1]?.tick ?? this.wanted) + this.part;
  }

  /** Whether this one is about to strike, or to be struck. */
  tense(id: number): boolean {
    return this.steps.slice(1).some((s) => s.events.some((e) => e.what === 'strike' && (e.by === id || e.on === id)));
  }

  /** What it feels at the moment that is shown. */
  thinking = (id: number): Thinking | undefined => this.steps[this.part < 0.5 ? 1 : 2]?.thoughts.get(id);

  private step(): void {
    for (const [id, k] of this.island.kinds) this.kinds.set(id, k);
    this.island.step();
    for (const [id, k] of this.island.kinds) this.kinds.set(id, k);
  }

  private note(): void {
    const { tick, animals, events } = this.island;
    const where = new Map(animals.map((a) => [a.id, stand(a)]));
    for (const e of events) if (e.what === 'death') where.set(e.id, stand(e.animal));
    this.steps.push({ tick, where, events, thoughts: new Map(this.island.thoughts) });
    if (this.steps.length > 4) this.steps.shift();
  }

  /** So many steps later. */
  advance(steps: number): void {
    this.part += steps;
    while (this.part >= 1) {
      this.part--;
      this.step();
      this.note();
      if (this.island.tick % KEEPS === 0) this.keep(this.island.save());
      const [, now] = this.steps as [Step, Step];
      this.events.push(...now.events);
      for (const e of now.events) {
        if (e.what !== 'death') continue;
        const by = now.events.find((s) => s.what === 'strike' && s.hit && s.on === e.id) as Extract<Event, { what: 'strike' }> | undefined;
        this.fallen.set(e.id, { stand: now.where.get(e.id)!, at: now.tick, by: by?.by ?? 0, taken: by?.taken ?? 0, meal: by?.meal ?? 0 });
      }
    }
    this.show(steps);
  }

  private show(steps: number): void {
    const [was, now, next, then] = this.steps as [Step, Step, Step, Step];
    const t = this.part;
    this.seen.clear();
    for (const [id, b] of now.where) {
      if (this.fallen.has(id)) continue;
      const c = next.where.get(id) ?? b;
      const [a, d] = [was.where.get(id) ?? b, then.where.get(id) ?? c];
      const far = Math.hypot(c.x - b.x, c.y - b.y);
      const said = t < 0.5 ? b : c;
      // whoever has just caught its prey is eating it
      const meal = said.mood === 'rest' || said.mood === 'hunt' ? this.fallen.get(said.about) : undefined;
      const mood = meal?.by === id && this.tick - meal.at <= meal.meal ? { ...said, mood: 'feed' as const } : said;
      const manner = this.manners.get(id) ?? { phase: (id * 0.618) % 1, effort: 0, bow: 0, nearX: 0, nearY: 0 };
      const share = 1 - Math.exp(-2.5 * steps);
      manner.phase = (manner.phase + steps * Math.min(BEATS, far / this.stride(b.animal, this.kinds))) % 1;
      manner.effort = toward(manner.effort, clamp(far / 0.12), share);
      // whoever eats lifts its head now and then
      const looks = mood.mood === 'graze' && Math.sin((this.tick + id * 7) * 0.4) > 0.75;
      manner.bow = toward(manner.bow, looks ? 0 : NOD[mood.mood], share);
      this.manners.set(id, manner);
      const limps = LIMP * b.animal.hurt * manner.effort * Math.max(0, Math.sin(manner.phase * 2 * Math.PI)); // it goes down on one side of its beat
      this.seen.set(id, {
        animal: b.animal, mood: mood.mood, about: mood.about, ...manner, bow: manner.bow + limps, fallen: -1, gone: 0, sunk: 0, up: 0,
        x: through(a.x, b.x, c.x, d.x, t), y: through(a.y, b.y, c.y, d.y, t), hx: toward(b.hx, c.hx, t), hy: toward(b.hy, c.hy, t),
        grown: clamp((this.tick - b.animal.born) / GROWS),
      });
    }
    for (const [id, { stand: s, at, taken, meal }] of this.fallen) {
      const fallen = this.tick - at;
      if (fallen > meal + LIES + SINKS) this.fallen.delete(id);
      else this.seen.set(id, { ...s, phase: 0, effort: 0, bow: 0, grown: clamp((at - s.animal.born) / GROWS), fallen, gone: meal ? taken * clamp(fallen / meal) : 0, sunk: clamp((fallen - meal - LIES) / SINKS), up: 0 });
    }
    for (const id of this.manners.keys()) if (!now.where.has(id)) this.manners.delete(id);
    this.dine(1 - Math.exp(-1.2 * steps));
    this.leap(now, t);
    this.leap(next, t - 1);
  }

  /** Whoever eats its prey stands with its mouth on it, and tears at it. */
  private dine(share: number): void {
    for (const [id, s] of this.seen) {
      const manner = this.manners.get(id);
      if (!manner || s.fallen >= 0) continue;
      const prey = s.mood === 'feed' ? this.seen.get(s.about) : undefined;
      let [x, y] = [0, 0];
      if (prey && prey.fallen >= 0) {
        const [dx, dy] = [prey.x - s.x, prey.y - s.y];
        const d = Math.hypot(dx, dy) + 1e-6;
        const come = Math.max(0, d - BITES * lengthOf(s.animal.mass, s.grown));
        [x, y] = [(dx / d) * come, (dy / d) * come];
        Object.assign(s, { hx: toward(s.hx, dx / d, clamp(prey.fallen / 2)), hy: toward(s.hy, dy / d, clamp(prey.fallen / 2)), bow: s.bow + 0.16 * clamp(prey.fallen / 2) * Math.sin(this.tick * 2.4 + id) });
      }
      [manner.nearX, manner.nearY] = [toward(manner.nearX, x, share), toward(manner.nearY, y, share)];
      s.x += manner.nearX;
      s.y += manner.nearY;
    }
  }

  /** A strike: the hunter springs at its prey, and falls back if it missed. `since` is from one step before to one after. */
  private leap({ events }: Step, since: number): void {
    const near = 1 - Math.abs(since);
    const spring = near * near * (3 - 2 * near);
    for (const e of events) {
      if (e.what !== 'strike') continue;
      const [by, on] = [this.seen.get(e.by), this.seen.get(e.on)];
      if (!by || !on) continue;
      const [dx, dy] = [on.x - by.x, on.y - by.y];
      const d = Math.hypot(dx, dy) + 1e-6;
      Object.assign(by, { hx: toward(by.hx, dx / d, spring), hy: toward(by.hy, dy / d, spring), x: by.x + dx * spring * 0.55, y: by.y + dy * spring * 0.55, bow: toward(by.bow, since < -0.4 ? -0.5 : 0.7, spring), effort: Math.max(by.effort, spring), mood: 'hunt', about: e.on, up: 1.2 * near * (1 - near) });
      if (!e.hit) Object.assign(on, { x: on.x + (dx / d) * spring * 0.5, y: on.y + (dy / d) * spring * 0.5, effort: 1 });
    }
  }
}
