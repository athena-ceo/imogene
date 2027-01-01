// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How a plant's tips grow and divide, year after year. Buds look for light and share what comes up from the root, as in the
// self-organising trees of Palubicki and others (2009), after Borchert and Honda (1984).
import type { Chance } from '../creatures/exact';
import { add, clamp, cross, unit, type V } from '../silica/space';
import type { Genes } from './genome';

const TURN = Math.PI * 2;
export const GOLDEN = TURN * 0.381966;
const MOST = 2600; // joints of one plant, on all its stems
export const UP: V = [0, 1, 0];

/** A joint of a stem. */
export type Joint = {
  p: V; way: V; parent: number; kids: number[];
  /** The joint that carries the same stem on, if any. */
  next: number;
  /** 0 on the trunk, one more on each branch of a branch. */
  order: number; year: number;
  /** Which way things point that grow out of it: turned from joint to joint. */
  turn: number;
  /** Joints from the foot, by way of the stem. */
  far: number;
  /** Where it is on its own stem, from 0 to 1, and how many joints come after it there. */
  along: number; after: number;
  /** The tips it feeds. */
  tips: number;
};
type Bud = { on: number; way: V; leads: boolean; light: number; flow: number };

/** A way at some angle from another, turned around it. */
export function aside(way: V, angle: number, turn: number): V {
  const a = unit(cross(Math.abs(way[1]) > 0.95 ? [1, 0, 0] : UP, way));
  const b = cross(way, a);
  return unit(add(add([0, 0, 0], way, Math.cos(angle)), add(add([0, 0, 0], a, Math.cos(turn)), b, Math.sin(turn)), Math.sin(angle)));
}

/** What is in the shade: each joint darkens a widening pyramid below it. */
class Shade {
  private n = 56;
  private all = new Float32Array(this.n ** 3);
  private at = (p: V): V => [Math.round(p[0] / 1.2 + this.n / 2), Math.round(p[1] / 1.2 + 3), Math.round(p[2] / 1.2 + this.n / 2)];
  private cell = (x: number, y: number, z: number): number => (x < 0 || y < 0 || z < 0 || x >= this.n || y >= this.n || z >= this.n ? -1 : (y * this.n + z) * this.n + x);

  fill(joints: readonly Joint[]): void {
    this.all.fill(0);
    for (const { p } of joints) {
      const [x, y, z] = this.at(p);
      for (let d = 0; d < 6; d++)
        for (let i = -d; i <= d; i++)
          for (let j = -d; j <= d; j++) {
            const k = this.cell(x + i, y - d, z + j);
            if (k >= 0) this.all[k]! += 0.22 * 0.62 ** d;
          }
    }
  }
  read(p: V): number {
    const k = this.cell(...this.at(p));
    return k < 0 ? 0 : this.all[k]!;
  }
  /** Towards the light. */
  lighter(p: V): V {
    const s = (d: V): number => this.read(add(p, d, 1.3));
    return [s([-1, 0, 0]) - s([1, 0, 0]), s([0, -1, 0]) - s([0, 1, 0]), s([0, 0, -1]) - s([0, 0, 1])];
  }
}

/** One stem and its branches. `together`: how many stems the plant has. */
export function frame({ frame: g, stem: s }: Genes, c: Chance, together: number): Joint[] {
  const most = Math.max(g.first + 1, MOST / together);
  const joints: Joint[] = [{ p: [0, 0, 0], way: UP, parent: -1, kids: [], next: -1, order: 0, year: 0, turn: c() * TURN, far: 0, along: 0, after: 0, tips: 0 }];
  const [side, phase, swing] = [c() * TURN, c() * TURN, c() < 0.5 ? 1 : -1];
  joints[0]!.way = aside(UP, s.lean, side);
  let buds: Bud[] = [];
  const shade = new Shade();

  /** A shoot of so many joints. Gives the joint it ends on. */
  const shoot = (on: number, out: V, many: number, leads: boolean, year: number): number => {
    let [i, way] = [on, out];
    for (let k = 0; k < many && joints.length < most; k++) {
      const from = joints[i]!;
      const order = from.order + (leads || k ? 0 : 1);
      const level = order ? 1 : 0.25; // a trunk minds its weight less than a branch
      let want = add(way, UP, g.rise * (g.rise < 0 && year ? 0.8 * Math.min(Math.max(order - 0.75, 0), 1.5) : 0.22 * level));
      if (year) want = add(want, shade.lighter(from.p), g.light * 0.35);
      want = add(want, [c() - 0.5, (c() - 0.5) * 0.6, c() - 0.5], s.wander);
      if (!order) {
        const a = phase + swing * from.far * (TURN / Math.max(10, g.first)) * 1.15;
        want = add(add(want, [Math.cos(a), 0, Math.sin(a)], s.curve * (5 / (g.first + 4))), UP, s.curve * 0.1);
      }
      way = unit(want);
      if (year && order && from.p[1] + way[1] < 1.5) break; // the ground is near
      const n = joints.length;
      joints.push({ p: add(from.p, way, year ? 1 : 1 - g.crowd * clamp((k / many - 0.45) / 0.12)), way, parent: i, kids: [], next: -1, order, year, turn: from.turn + s.turn, far: from.far + 1, along: 0, after: 0, tips: 0 });
      from.kids.push(n);
      if (leads || k) from.next = n;
      if (c() < g.wake * (k === many - 1 && g.fork > 0.5 ? 0 : 1) && (year || k >= many * g.bare)) buds.push({ on: n, way: aside(way, g.open * (0.8 + 0.4 * c()), from.turn + s.turn), leads: false, light: 0, flow: 0 });
      i = n;
    }
    const end = joints[i]!;
    if (c() < g.fork) for (let k = 0; k < g.arms; k++) buds.push({ on: i, way: aside(end.way, g.open * (0.75 + 0.4 * c()), end.turn + (k / g.arms) * TURN + c() * 0.4), leads: false, light: 0, flow: 0 });
    else buds.push({ on: i, way: end.way, leads: true, light: 0, flow: 0 });
    return i;
  };
  shoot(0, joints[0]!.way, g.first, true, 0);

  for (let year = 1; year <= g.years && joints.length < most; year++) {
    shade.fill(joints);
    const light = new Float64Array(joints.length);
    for (const b of buds) light[b.on]! += b.light = Math.max(0.02, 1.1 - shade.read(add(joints[b.on]!.p, b.way, 1.4)));
    for (let i = joints.length - 1; i > 0; i--) light[joints[i]!.parent]! += light[i]!;
    // what the root sends up, and how each joint shares it between what leads and what does not
    const flow = new Float64Array(joints.length);
    flow[0] = g.vigour * light[0]!;
    const own = new Map<number, Bud[]>();
    for (const b of buds) own.set(b.on, [...(own.get(b.on) ?? []), b]);
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i]!;
      const ways = [...j.kids.map((k) => ({ kid: k, bud: null as Bud | null, part: light[k]! * (k === j.next ? g.rule : 1 - g.rule) })), ...(own.get(i) ?? []).map((b) => ({ kid: -1, bud: b as Bud | null, part: b.light * (b.leads ? g.rule : 1 - g.rule) }))];
      const all = ways.reduce((n, w) => n + w.part, 1e-9);
      for (const w of ways) {
        const share = (flow[i]! * w.part) / all;
        if (w.bud) w.bud.flow = share;
        else flow[w.kid] = share;
      }
    }
    const now = buds;
    buds = [];
    for (const b of now) {
      const many = Math.min(6, Math.floor(b.flow + 0.25));
      if (many > 0) shoot(b.on, b.way, many, b.leads, year);
      else if (b.light > 0.12) buds.push(b); // it waits for a better year, unless it is in the dark
    }
  }

  for (let i = joints.length - 1; i >= 0; i--) {
    const j = joints[i]!;
    j.tips ||= 1;
    j.after = j.next < 0 ? 0 : joints[j.next]!.after + 1;
    if (j.parent >= 0) joints[j.parent]!.tips += j.tips;
  }
  // where each is on its own stem
  for (const [i, j] of joints.entries()) {
    if (j.parent >= 0 && joints[j.parent]!.next === i) continue;
    const many = j.after + (j.parent >= 0 ? 1 : 0);
    for (let [k, n] = [i, j.parent >= 0 ? 1 : 0]; k >= 0; k = joints[k]!.next, n++) joints[k]!.along = many ? n / many : 1;
  }
  return joints;
}
