// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From genes to a body: stems, then what they carry.
import { type Chance, chance } from '../creatures/exact';
import { add, clamp, unit, type V } from '../silica/space';
import { type Flesh, type Hold, smoothly, tip, Tissue } from '../rooted/tissue';
import { ending, flower, fruit } from './flower';
import { aside, frame, GOLDEN, type Joint, UP } from './frame';
import type { Genes, Plant } from './genome';
import { blade, bladeWeight, feather, tinted } from './leaf';

const TURN = Math.PI * 2;
const SUNK = 0.1; // metres that go into the ground
const DRAWN = 90_000; // triangles of leaves that one plant may have
const THORNS = 1500; // and so many thorns

/** One stem from the ground, with all its branches. `together`: how many stand together. `plain`: as below. */
function shoot(g: Genes, c: Chance, tissue: Tissue, foot: V, out: V, size: number, late: number, together: number, plain: number): void {
  const { stem: s, leaf: l, flower: f, guard } = g;
  const joints = frame(g, c, together);
  const high = Math.max(...joints.map((j) => j.p[1]), 1);
  const scale = (s.tall * size) / high;
  for (const j of joints) {
    const p = add([0, 0, 0], j.p, scale);
    j.p = add(add(foot, p), out, 0.35 * p[1] * clamp(p[1] / (s.tall + 0.1)));
  }
  const top = s.tall * size;
  const soft = clamp(1.15 - (s.stout / (s.tall * 0.03 + 0.02)) * 0.45 - 0.2 * guard.tough, 0.06, 1);
  const up = (p: V): number => soft * clamp((p[1] - foot[1]) / Math.max(top, 0.3)) * clamp(top / 1.2, 0.1, 1);
  const most = joints[0]!.tips;
  const longest = Math.max(...joints.map((j) => j.far));
  const born = (j: Joint): number => late + (0.62 * j.far) / longest;
  const thick = (j: Joint): number => {
    const share = (j.tips / most) ** (1 / s.pipe) * (1 - s.taper * (j.far / longest) * (j.order ? 0.5 : 1));
    const swollen = j.order ? 1 : 1 + s.bulge * Math.exp(-(((j.along - 0.36) / 0.3) ** 2));
    return Math.max(0.0035, s.stout * Math.sqrt(size) * share * swollen);
  };

  // stems
  const care = clamp(Math.sqrt(60 / (most * together * plain)), 0.3, 1); // the more stems there are, the plainer each is drawn
  let spikes = 0;
  joints.forEach((j, i) => {
    if (j.parent >= 0 && joints[j.parent]!.next === i) return;
    const line = j.parent >= 0 ? [joints[j.parent]!, j] : [j];
    while (line.at(-1)!.next >= 0) line.push(joints[line.at(-1)!.next]!);
    if (line.length < 2) return;
    const [root, ends] = [j.parent < 0, line.at(-1)!];
    const places = line.map((q) => q.p);
    if (root) places[0] = add(places[0]!, UP, -SUNK);
    const radii = line.map((q, n) => (n || root ? thick(q) : thick(line[1]!)));
    const at = (t: number): number => {
      const x = t * (line.length - 1);
      const n = Math.min(line.length - 2, Math.floor(x));
      return radii[n]! + (radii[n + 1]! - radii[n]!) * (x - n);
    };
    const wide = Math.max(...radii);
    const ridged = s.ribs >= 3 && s.ridge > 0.02 && (care > 0.6 || wide > 0.07); // on a bush, only the thick ones show their ribs
    const bare = wide < 0.012 && joints.length > 400;
    const steps = Math.round(clamp(line.length * (bare ? 1 : 1 + (root ? 1.2 : 0.5) * care), 3, (ridged || s.rings > 0.03 ? 110 : 60) * care));
    const sides = ridged && wide > 0.03 ? Math.min(72, s.ribs * Math.round(2 + 3 * care)) : Math.round(clamp((4 + wide * 90) * (0.55 + 0.45 * care), bare || care < 0.5 ? 3 : 5, 20));
    const own = (t: number): number => at(t) * (root ? 1 + 0.55 * Math.exp(-t * 16) * (1 - clamp(s.ridge * 6)) : 1);
    const round = clamp((wide * 1.3) / (line.length * scale), 0.01, 0.4);
    const radius = (t: number, turn: number): number =>
      own(t) * (ridged ? 1 - s.ridge * (1 - Math.abs(Math.cos((turn * s.ribs * TURN) / 2))) * 1.6 : 1) * (1 + s.rings * Math.abs(Math.sin(t * (line.length - 1) * Math.PI)) ** 0.5) * (ridged || ends.tips === 1 ? tip(t, round) : 1);
    const green = clamp(s.ridge * 5); // a stem with ribs does the work of leaves
    tissue.tube(smoothly(places, steps), {
      sides, radius, born: (t) => born(line[Math.min(line.length - 1, Math.round(t * (line.length - 1)))]!),
      hold: (t) => ({ foot, up: up(places[Math.round(t * (line.length - 1))]!), base: foot, along: 0 }),
      hue: (t) => tinted('wood', Math.max(green, clamp(1 - wide / 0.03) * 0.8, 0.45 * (1 - at(t) / Math.max(s.stout, 1e-4)))), mark: (_, turn) => (ridged ? 0.02 + 0.96 * Math.abs(Math.cos((turn * s.ribs * TURN) / 2)) : 0),
    });
    // thorns, in tufts on the ribs, or alone all around
    if (guard.thorns && wide > 0.008 && (ridged || j.order < 3)) {
      const rows = Math.max(1, Math.round(line.length * (ridged ? 0.9 : 0.6)));
      for (let n = 0; n < rows; n++)
        for (let k = 0; k < (ridged ? s.ribs : Math.ceil(guard.thorns / 4)) && spikes < THORNS / (together * plain); k++) {
          const t = clamp((n + 0.7 + 0.15 * (k % 2)) / (rows + 0.4), 0.02, 0.985);
          const x = t * (line.length - 1);
          const a = Math.min(line.length - 2, Math.floor(x));
          const p = add(places[a]!, add(places[a + 1]!, places[a]!, -1), x - a);
          const turn = ridged ? (k / s.ribs) * TURN : (n * 3 + k) * GOLDEN;
          const way = unit(add(places[a + 1]!, places[a]!, -1));
          // the same two directions as the tube takes, so that they stand on its ribs
          const first: V = Math.abs(way[1]) > 0.9 ? unit(add([1, 0, 0], way, -way[0])) : unit(add(UP, way, -way[1]));
          const over: V = [way[1] * first[2] - way[2] * first[1], way[2] * first[0] - way[0] * first[2], way[0] * first[1] - way[1] * first[0]];
          const outwards = unit(add(add([0, 0, 0], first, Math.cos(turn)), over, Math.sin(turn)));
          const base = add(p, outwards, at(t) * 0.96 * tip(t, round));
          const tuft = ridged ? clamp(Math.round(guard.thorns / 3), 1, 4) : 1;
          for (let q = 0; q < tuft; q++, spikes++) {
            const w = unit(tuft > 1 ? add(add(outwards, way, 0.8 * Math.cos(q * 2.4 + k)), over, 0.5 * Math.sin(q * 2.4 + k)) : add(outwards, way, 0.3));
            const long = guard.thorn * (0.7 + 0.5 * c());
            const hold: Hold = { foot, up: up(p), base: foot, along: 0 };
            tissue.tube([base, add(base, w, long * 0.5), add(base, w, long)], { sides: 3, radius: (v) => Math.max(0.0035, long * 0.07) * (1 - v), born: () => born(line[a]!) + 0.15, hold: () => hold, hue: (v) => tinted('thorn', v) });
          }
        }
    }
  });

  // flowers along a stem, and at its tips
  const spiked = (j: Joint): boolean => f.spike > 0.06 && j.order === 0 && j.along > 1 - f.spike && j.after > 0;
  const tips = joints.filter((j) => !j.kids.length);
  const blooming = tips.filter((_, n) => (n === 0 && f.bloom > 0.05 ? true : c() < f.bloom)).slice(0, Math.ceil(90 / together));
  const along = joints.filter(spiked);
  const others = blooming.length * together + along.length * l.whorl - 1 + (plain - 1) * 3;
  for (const j of along) {
    const t = (j.along - 1 + f.spike) / f.spike;
    for (let k = 0; k < Math.max(1, Math.min(3, l.whorl)); k++) {
      const turn = j.turn + (k / Math.max(1, l.whorl)) * TURN;
      const way = unit(add(aside(j.way, 1.25 - 0.5 * t, turn), UP, -0.55 * f.nod));
      const short = f.petal * 0.3 * (1 - 0.6 * t);
      const at = add(j.p, way, thick(j) + short);
      const hold: Hold = { foot, up: up(j.p), base: j.p, along: 0.3 };
      tissue.tube([j.p, add(j.p, way, short * 0.6), at], { sides: 4, radius: () => Math.max(0.004, f.petal * 0.03), born: () => born(j), hold: () => hold, hue: () => tinted('wood', 1) });
      flower(tissue, f, { at, way, size: 1 - 0.68 * t, open: 1 - t * t, born: born(j) + 0.12, hold, others });
    }
  }
  for (const j of blooming) ending(tissue, f, { at: j.p, way: j.way, size: clamp(1.15 - joints.length / 2600, 0.5, 1) * (0.9 + 0.2 * c()) * Math.sqrt(size), open: 1, born: born(j) + 0.1, hold: { foot, up: up(j.p), base: j.p, along: 0.25 }, others }, c, thick(j));

  // leaves, on the joints that still have theirs
  const leafy = joints.filter((j) => j.after < l.keep && j.parent >= 0 && !(f.spike > 0.06 && j.order === 0 && j.along > 1 - f.spike) && !(j.order === 0 && g.frame.years > 2 && j.kids.length > 1));
  const wanted = leafy.length * l.whorl * together;
  const whole = l.parts >= 2;
  const fine = clamp(1.35 - (wanted * (whole ? 1 + l.parts / 3 : 1)) * plain / 260, 0, 1);
  const weight = wanted * (l.thick > 0.1 ? 300 : bladeWeight({ ...l, fine: whole ? 0 : fine }) * (whole ? 2 * l.parts : 1) + (whole ? 200 : 0));
  const some = Math.min(1, DRAWN / plain / Math.max(1, weight));
  const pairs = Math.max(3, Math.round(l.parts * Math.max(0.35, some ** 0.5))); // first fewer leaflets, then fewer leaves
  const kept = Math.min(1, whole ? (some * l.parts) / pairs : some);
  const larger = kept ** -0.35;
  const bends = clamp(1 - guard.tough * 0.8 - l.thick, 0.05, 1);
  for (const j of leafy) {
    const old = clamp((j.after + 0.5) / Math.min(l.keep, joints.length - 1 || 1));
    for (let k = 0; k < l.whorl; k++) {
      if (c() > kept) continue;
      const turn = j.turn + (k / l.whorl) * TURN;
      const way = aside(j.way, l.splay * (0.22 + 0.78 * old) * (0.9 + 0.2 * c()), turn);
      const grown = larger * (0.55 + 0.45 * Math.sqrt(old)) * (0.85 + 0.3 * c()) * (joints.length > 300 ? 1 : Math.sqrt(size)) * (1 - l.less * j.along);
      const base = add(j.p, aside(j.way, Math.PI / 2, turn), thick(j) * 0.8);
      const lift = up(j.p);
      const b = { long: l.long * grown, wide: l.wide * grown, peak: l.peak, stalk: l.stalk, lobes: l.lobes, deep: l.deep, droop: l.droop * (0.5 + 0.7 * old), curl: l.curl * (1.25 - 0.9 * old), fold: l.fold, thick: l.thick, fine };
      const set = { base, way, up: j.way, born: born(j) + 0.12 + 0.05 * c(), hold: (u: number): Hold => ({ foot, up: lift, base, along: bends * (0.12 + 0.6 * u) }) };
      if (whole) feather(tissue, b, pairs, set);
      else blade(tissue, b, set, 'leaf');
    }
    if (f.fruit > 0.03 && c() < f.fruit * clamp(40 / leafy.length, 0.02, 1)) fruit(tissue, f.berry * (0.8 + 0.4 * c()), add(j.p, aside(j.way, Math.PI / 2, j.turn + 1), thick(j)), aside(j.way, 1.3, j.turn + 1), born(j) + 0.22, foot, up(j.p));
  }
}

/** `plain`: 1 for one that is looked at closely, and more for one that is seen among many, in its same shape but with fewer triangles. */
export function bodyOf(k: Plant, plain = 1): Flesh {
  const tissue = new Tissue();
  const c = chance(k.seed * 31 + 7);
  const { shoots, spread } = k.genes.frame;
  for (let n = 0; n < shoots; n++) {
    const far = n ? Math.sqrt((n + 0.3) / shoots) : 0;
    const a = n * GOLDEN + c() * 0.4;
    const out: V = [Math.cos(a) * far, 0, Math.sin(a) * far];
    shoot(k.genes, c, tissue, add([0, 0, 0], out, spread), out, shoots > 1 ? (1 - 0.35 * far) * (0.75 + 0.35 * c()) : 1, shoots > 1 ? 0.2 * c() : 0, shoots, plain);
  }
  return tissue.flesh();
}
