// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The bodies of what grows on the island. Each has places on its skin, so that any image can be worn by it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Point = THREE.Vector3;
type Chance = () => number;
const v = (x: number, y: number, z: number): Point => new THREE.Vector3(x, y, z);
const TURN = Math.PI * 2;

/** A grid of points as a surface: `at` gives the place and the skin for each row and column. */
function surface(rows: number, columns: number, at: (row: number, column: number) => { p: Point; u: number; v: number }): THREE.BufferGeometry {
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const a = at(j / rows, i / columns);
      position.push(a.p.x, a.p.y, a.p.z);
      uv.push(a.u, a.v);
      if (j < rows && i < columns) {
        const k = j * (columns + 1) + i;
        index.push(k, k + 1, k + columns + 1, k + 1, k + columns + 2, k + columns + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // where a surface closes on itself the two edges share one direction, or a line would show
  const n = g.getAttribute('normal');
  for (let j = 0; j <= rows; j++) {
    const [a, b] = [j * (columns + 1), j * (columns + 1) + columns];
    if (v(position[a * 3]!, position[a * 3 + 1]!, position[a * 3 + 2]!).distanceTo(v(position[b * 3]!, position[b * 3 + 1]!, position[b * 3 + 2]!)) > 1e-4) continue;
    const m = v(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    for (const k of [a, b]) n.setXYZ(k, m.x, m.y, m.z);
  }
  return g;
}

/** A limb along a curve. `radius` is its thickness along it and around it. */
export function limb(curve: THREE.Curve<Point>, radius: (along: number, around: number) => number, rows: number, columns: number, skin: [number, number]): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(rows, false);
  const points = curve.getSpacedPoints(rows);
  return surface(rows, columns, (along, around) => {
    const j = Math.round(along * rows);
    const a = -around * TURN;
    const r = radius(along, around);
    return {
      p: points[j]!.clone().addScaledVector(frames.normals[j]!, Math.cos(a) * r).addScaledVector(frames.binormals[j]!, Math.sin(a) * r),
      u: around * skin[0],
      v: along * skin[1],
    };
  });
}
const through = (...points: Point[]): THREE.Curve<Point> => new THREE.CatmullRomCurve3(points);

/** A dome or a cup that shows an image whole, its middle at the top. `high` gives the height from the middle, 0, to the edge, 1. */
export function dome(radius: number, high: (out: number) => number, lobes: number, depth: number, centre: Point): THREE.BufferGeometry {
  return surface(22, 72, (out, around) => {
    const a = -around * TURN;
    const wave = 1 + depth * Math.cos(a * lobes) * out * out;
    const r = out * radius * wave;
    return { p: v(Math.cos(a) * r, high(out) + depth * radius * 0.35 * Math.cos(a * lobes) * out ** 4, Math.sin(a) * r).add(centre), u: 0.5 + 0.47 * out * Math.cos(a), v: 0.5 + 0.47 * out * Math.sin(a) };
  });
}

export type Body = { part: string; geometry: THREE.BufferGeometry }[];

/** A stem that bends as if it had grown towards something, and a canopy. */
export function parasol(tall: number, wide: number, random: Chance): Body {
  const lean = random() * TURN;
  const far = tall * (0.1 + 0.16 * random());
  const [dx, dz] = [Math.cos(lean) * far, Math.sin(lean) * far];
  const crown = v(dx * 0.7, tall, dz * 0.7);
  const stem = limb(
    through(v(0, -0.6, 0), v(-dx * 0.25, tall * 0.22, -dz * 0.25), v(dx * 0.35, tall * 0.55, dz * 0.35), v(dx, tall * 0.82, dz), crown),
    // it flares at the root in ridges, as a fig does, and opens under the canopy
    (y, a) => wide * (0.06 + 0.16 * Math.exp(-y * 9) * (1 + 0.45 * Math.cos(a * TURN * 5)) + 0.07 * y ** 7),
    48, 30, [2, Math.max(1, Math.round(tall / 3))],
  );
  const lobes = 5 + Math.floor(random() * 5);
  const drop = wide * (0.3 + 0.2 * random());
  const cap = dome(wide, (r) => drop * (0.42 - r ** 2.6), lobes, 0.05, crown);
  const under = dome(wide * 0.985, (r) => drop * (0.42 - r ** 2.6) - wide * 0.05 * (1 - r ** 6) - 0.02 * wide, lobes, 0.05, crown);
  const threads: THREE.BufferGeometry[] = [];
  for (let i = 0; i < lobes * 2; i++) {
    const a = (i / (lobes * 2)) * TURN;
    const [x, z, y] = [crown.x + Math.cos(a) * wide * 0.93, crown.z + Math.sin(a) * wide * 0.93, crown.y - drop * 0.42];
    const long = wide * (0.25 + 0.5 * random());
    threads.push(limb(through(v(x, y, z), v(x * 1.01, y - long * 0.5, z * 1.01), v(x + 0.1 * Math.cos(a * 3), y - long, z + 0.1 * Math.sin(a * 3))), (t) => wide * (0.007 + 0.02 * Math.max(0, 1 - Math.abs(t - 0.93) / 0.07) ** 0.5), 32, 9, [1, 1]));
  }
  return [{ part: 'stem', geometry: stem }, { part: 'cap', geometry: cap }, { part: 'under', geometry: under }, { part: 'threads', geometry: mergeGeometries(threads)! }];
}

/** A shell wound on the logarithmic spiral, standing on its edge. */
export function shell(size: number, turns: number, ribs: number, rise = 0): THREE.BufferGeometry {
  const grow = Math.log(3.05) / TURN; // each whorl is three times as wide as the one inside it, and touches it
  const last = turns * TURN;
  const scale = size / Math.exp(grow * last);
  const rows = Math.round(turns * 110);
  return surface(rows, 36, (along, around) => {
    const w = last * along;
    const far = scale * Math.exp(grow * w);
    const lip = smoothly(0.965, 1, along);
    const rib = 1 + 0.085 * Math.abs(Math.sin((w * ribs) / TURN / 2 * TURN)) ** 0.7 + 0.16 * lip;
    const thick = far * 0.345 * rib;
    const a = -around * TURN;
    const from = far * 0.68;
    const r = from + Math.cos(a) * thick;
    return { p: v(Math.cos(w) * r, Math.sin(w) * r, Math.sin(a) * thick * 0.92 + rise * (last - w) * scale * 0.6), u: around * 2, v: (w / TURN) * 3 };
  });
}
const smoothly = (from: number, to: number, x: number): number => THREE.MathUtils.smoothstep(x, from, to);

/** Branches that divide and keep apart, thinner each time, ending round. */
export function coral(size: number, random: Chance): THREE.BufferGeometry {
  const limbs: THREE.BufferGeometry[] = [];
  const grow = (from: Point, way: Point, long: number, thick: number, depth: number): void => {
    const bend = v(random() - 0.5, random() * 0.5, random() - 0.5).multiplyScalar(0.5);
    const mid = from.clone().addScaledVector(way, long * 0.5).addScaledVector(bend, long * 0.35);
    const end = from.clone().addScaledVector(way.clone().add(bend).normalize(), long);
    const last = depth === 0;
    limbs.push(limb(through(from, mid, end), (t, a) => thick * (last ? Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2)) * (1 + 0.25 * t) : 1 - 0.28 * t) * (1 + 0.05 * Math.cos(a * TURN * 6)), last ? 14 : 10, 12, [1, Math.max(0.5, long)]));
    if (last) return;
    const parts = random() < 0.45 ? 3 : 2;
    const turn = random() * TURN;
    for (let i = 0; i < parts; i++) {
      const side = v(1, 0, 0).cross(way).normalize();
      const out = side.applyAxisAngle(way, turn + (i / parts) * TURN);
      grow(end.clone().addScaledVector(way, -thick * 0.4), way.clone().addScaledVector(out, 0.62 + 0.25 * random()).add(v(0, 0.22, 0)).normalize(), long * (0.68 + 0.2 * random()), thick * 0.74, depth - 1);
    }
  };
  const foot = 3 + Math.floor(random() * 3);
  for (let i = 0; i < foot; i++) {
    const a = ((i + random() * 0.5) / foot) * TURN;
    grow(v(Math.cos(a) * size * 0.05, -size * 0.06, Math.sin(a) * size * 0.05), v(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55).normalize(), size * 0.32, size * 0.065, 3);
  }
  return mergeGeometries(limbs)!;
}

/** A cushion whose folds really stand out: the form of its image pushes them. */
export function cushion(size: number, form: (x: number, y: number) => number, folds: number): THREE.BufferGeometry {
  return surface(90, 200, (down, around) => {
    const a = -around * TURN;
    const b = down * 2.05;
    const [x, z] = [Math.cos(a) * down, Math.sin(a) * down];
    const r = size * (1 + folds * (form(x * 0.94, z * 0.94) - 0.5));
    return { p: v(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * 0.82, Math.sin(b) * Math.sin(a) * r), u: 0.5 + 0.47 * x, v: 0.5 + 0.47 * z };
  });
}

/** Two rows of ribs meeting overhead, thicker at each joint. */
export function gateway(wide: number, tall: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    const [z, s] = [(k - 2) * wide * 0.27, 1 - 0.075 * Math.abs(k - 2)];
    const arch = through(v(-wide / 2, -1, z * 1.25), v(-wide * 0.56, tall * 0.42 * s, z * 1.1), v(-wide * 0.33, tall * 0.85 * s, z), v(0, tall * s, z), v(wide * 0.33, tall * 0.85 * s, z), v(wide * 0.56, tall * 0.42 * s, z * 1.1), v(wide / 2, -1, z * 1.25));
    parts.push(limb(arch, (t) => 0.3 * s * (0.8 + 0.42 * Math.abs(Math.sin(t * Math.PI * 13)) ** 0.6 + 0.6 * (2 * t - 1) ** 6), 156, 14, [2, 7]));
  }
  const back = through(v(0, tall * 0.8, -wide * 0.72), v(0, tall * 0.97, -wide * 0.3), v(0, tall * 1.03, 0), v(0, tall * 0.97, wide * 0.3), v(0, tall * 0.8, wide * 0.72));
  parts.push(limb(back, (t) => 0.26 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 8)) * (0.85 + 0.4 * Math.abs(Math.sin(t * Math.PI * 9))), 90, 14, [2, 4]));
  return mergeGeometries(parts)!;
}

/** A tall flower: a domed head of seeds and two rings of petals, turned a little to the sun. */
export function bloom(tall: number, wide: number, random: Chance): Body {
  const sway = tall * 0.12;
  const a0 = random() * TURN;
  const stem = limb(through(v(0, -0.3, 0), v(Math.cos(a0) * sway, tall * 0.5, Math.sin(a0) * sway), v(0, tall, 0)), (t) => wide * (0.05 - 0.018 * t + 0.05 * t ** 14), 26, 10, [1, 3]);
  const head = dome(wide * 0.52, (r) => wide * 0.24 * (1 - r * r), 1, 0, v(0, 0, 0));
  const petals: THREE.BufferGeometry[] = [];
  const count = 13;
  for (let ring = 0; ring < 2; ring++)
    for (let i = 0; i < count; i++) {
      const a = ((i + ring * 0.5) / count) * TURN;
      const petal = surface(10, 6, (t, s) => {
        const half = wide * 0.15 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7 * (1 - 0.2 * t);
        const [out, side] = [wide * (0.34 + (0.7 - ring * 0.1) * t), (s - 0.5) * 2 * half];
        return { p: v(Math.cos(a) * out - Math.sin(a) * side, wide * (-0.05 + ring * 0.03 + 0.1 * t + (0.16 + ring * 0.12) * t * t * (1.6 - t) - 0.6 * (side / wide) ** 2), Math.sin(a) * out + Math.cos(a) * side), u: s + i * 0.31, v: t };
      });
      petals.push(petal);
    }
  const tilt = new THREE.Matrix4().makeTranslation(0, tall, 0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.38 + random() * 0.25, 0, -0.5 - random() * 0.2)));
  return [
    { part: 'stem', geometry: stem },
    { part: 'head', geometry: head.applyMatrix4(tilt) },
    { part: 'petals', geometry: mergeGeometries(petals)!.applyMatrix4(tilt) },
  ];
}

/** One leaf of grass, a metre high, bending over. */
export function blade(): THREE.BufferGeometry {
  return surface(5, 1, (t, s) => ({ p: v((s - 0.5) * 0.1 * (1 - t) ** 0.6, t * (1 - 0.18 * t), 0.42 * t * t), u: s, v: t }));
}

/** A ball that shows an image on every side. */
const ball = (r: number, squash: number, centre: Point): THREE.BufferGeometry =>
  surface(20, 32, (down, around) => {
    const [a, b] = [-around * TURN, down * Math.PI];
    return { p: v(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * squash, Math.sin(b) * Math.sin(a) * r).add(centre), u: around * 2, v: down };
  });

/** A stem that divides once, each branch holding a ball. */
export function globe(tall: number, wide: number, random: Chance): Body {
  const [fork, turn, many] = [tall * (0.35 + 0.2 * random()), random() * TURN, 2 + Math.floor(random() * 3)];
  const stems = [limb(through(v(0, -0.6, 0), v(wide * 0.06, fork * 0.5, 0), v(0, fork, 0)), (y) => wide * (0.09 + 0.12 * Math.exp(-y * 8)), 20, 14, [2, 2])];
  const balls: THREE.BufferGeometry[] = [];
  for (let i = 0; i < many; i++) {
    const [a, out, up] = [turn + (i / many) * TURN, wide * (0.55 + 0.25 * random()), tall * (0.75 + 0.35 * random())];
    const [x, z, r] = [Math.cos(a) * out, Math.sin(a) * out, wide * (0.34 + 0.24 * random())];
    stems.push(limb(through(v(0, fork - 0.1, 0), v(x * 0.7, mix(fork, up, 0.45), z * 0.7), v(x, up, z)), () => wide * 0.05, 18, 10, [1, 2]));
    balls.push(ball(r, 0.9, v(x, up + r * 0.7, z)));
  }
  return [{ part: 'stem', geometry: mergeGeometries(stems)! }, { part: 'cap', geometry: mergeGeometries(balls)! }];
}
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A leaning trunk with a head of long arching leaves. */
export function palm(tall: number, wide: number, random: Chance): Body {
  const lean = random() * TURN;
  const top = v(Math.cos(lean) * tall * 0.25, tall, Math.sin(lean) * tall * 0.25);
  const stem = limb(through(v(0, -0.6, 0), v(top.x * 0.2, tall * 0.4, top.z * 0.2), top), (y) => wide * (0.055 + 0.07 * Math.exp(-y * 9) + 0.012 * Math.abs(Math.sin(y * 40))), 60, 12, [1, 5]);
  const many = 9 + Math.floor(random() * 5);
  const leaves = Array.from({ length: many }, (_, i) => {
    const [a, long, rise] = [(i / many) * TURN + random() * 0.3, wide * (1.2 + 0.5 * random()), 0.5 + 0.5 * random()];
    return surface(16, 6, (t, s) => {
      const half = wide * 0.2 * Math.sin(Math.PI * (0.08 + 0.92 * t)) ** 0.6;
      const [out, side] = [long * t, (s - 0.5) * 2 * half];
      const y = long * (rise * t - 1.25 * t * t) - 0.9 * Math.abs(side) + 0.05 * wide * Math.cos(t * 60) * Math.abs(s - 0.5);
      return { p: v(Math.cos(a) * out - Math.sin(a) * side, y, Math.sin(a) * out + Math.cos(a) * side).add(top), u: s, v: t * 2 };
    });
  });
  return [{ part: 'stem', geometry: stem }, { part: 'cap', geometry: mergeGeometries(leaves)! }];
}

/** A ribbed column with arms, as a tall cactus. */
export function candle(tall: number, wide: number, random: Chance): Body {
  const round = (t: number): number => Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2));
  const ribs = 8 + Math.floor(random() * 5);
  const column = (path: THREE.Curve<Point>, r: number, long: number): THREE.BufferGeometry => limb(path, (t, a) => r * round(t) * (1 + 0.14 * Math.cos(a * TURN * ribs)), 40, ribs * 6, [2, Math.max(1, Math.round(long / 3))]);
  const parts = [column(through(v(0, -0.5, 0), v(0, tall * 0.5, 0), v(0, tall, 0)), wide * 0.24, tall)];
  for (let i = 0, a = random() * TURN; i < 1 + Math.floor(random() * 4); i++, a += 1.7 + random()) {
    const [from, out, up] = [tall * (0.25 + 0.3 * random()), wide * (0.55 + 0.2 * random()), tall * (0.25 + 0.3 * random())];
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    parts.push(column(through(v(0, from, 0), v(x * 0.8, from + out * 0.12, z * 0.8), v(x, from + out * 0.6, z), v(x, from + up, z)), wide * 0.15, up));
  }
  return [{ part: 'cap', geometry: mergeGeometries(parts)! }];
}

/** Young ferns, each still wound on itself. */
export function fern(tall: number, wide: number, random: Chance): Body {
  const parts: THREE.BufferGeometry[] = [];
  const many = 2 + Math.floor(random() * 3);
  for (let i = 0; i < many; i++) {
    const [a, high, coil] = [(i / many) * TURN + random(), tall * (0.6 + 0.4 * random()), wide * (0.34 + 0.16 * random())];
    const at = (out: number, y: number): Point => v(Math.cos(a) * out, y, Math.sin(a) * out);
    const points = [at(0, -0.5), at(-wide * 0.12, high * 0.35), at(-wide * 0.08, high * 0.7)];
    for (let k = 0; k <= 26; k++) {
      const [w, r] = [Math.PI - (k / 26) * TURN * 2.2, coil * Math.exp(-k * 0.075)];
      points.push(at(coil + Math.cos(w) * r, high + Math.sin(w) * r));
    }
    parts.push(limb(new THREE.CatmullRomCurve3(points), (t, s) => wide * (0.12 * (1 - 0.78 * t)) * (1 + 0.12 * Math.cos(s * TURN * 5)), 150, 12, [2, 8]));
  }
  return [{ part: 'cap', geometry: mergeGeometries(parts)! }];
}

/** A band that turns over itself before it closes, standing on its edge. */
export function ring(size: number): THREE.BufferGeometry {
  return surface(200, 24, (along, around) => {
    const [w, a] = [along * TURN, -around * TURN];
    const [flat, twist] = [Math.cos(a) * size * 0.3, w * 1];
    const [x, z] = [flat * Math.cos(twist) - Math.sin(a) * size * 0.09 * Math.sin(twist), flat * Math.sin(twist) + Math.sin(a) * size * 0.09 * Math.cos(twist)];
    return { p: v(Math.cos(w) * (size + x), Math.sin(w) * (size + x), z), u: around * 2, v: along * 8 };
  });
}

/** One thread tied to itself. */
export function knot(size: number): THREE.BufferGeometry {
  class Tied extends THREE.Curve<Point> {
    override getPoint(t: number, on = v(0, 0, 0)): Point {
      const w = t * TURN;
      const r = size * (0.68 + 0.3 * Math.cos(3 * w));
      return on.set(Math.cos(2 * w) * r, Math.sin(2 * w) * r, size * 0.34 * Math.sin(3 * w));
    }
  }
  return limb(new Tied(), () => size * 0.17, 260, 22, [2, 14]);
}

/** A tower wound as a narwhal's tooth, its foot in the ground. */
export function horn(tall: number): THREE.BufferGeometry {
  return surface(200, 40, (up, around) => {
    const a = -around * TURN;
    const thick = tall * 0.17 * (1 - up) ** 0.75 * (1 + 0.2 * Math.abs(Math.sin(a * 1.5 + up * 26)) ** 0.7);
    const bend = tall * 0.12 * Math.sin(up * 2.4);
    return { p: v(Math.cos(a) * thick + bend, up * tall - 1, Math.sin(a) * thick), u: around * 2, v: up * 5 };
  });
}

/** Two rows of tusks leaning towards each other, which never meet. */
export function tusks(wide: number, tall: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++)
    for (const side of [-1, 1]) {
      const [z, s] = [(k - 1.5) * wide * 0.36, 1 - 0.13 * k];
      parts.push(limb(through(v(side * wide * 0.5, -1, z), v(side * wide * 0.66, tall * 0.45 * s, z), v(side * wide * 0.5, tall * 0.9 * s, z), v(side * wide * 0.16, tall * 1.2 * s, z)), (t) => 0.55 * (1 - t) ** 0.6 * (1 + 0.1 * Math.abs(Math.sin(t * 40))), 60, 14, [2, 4]));
    }
  return mergeGeometries(parts)!;
}
