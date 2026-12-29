// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { difference, fault, measure } from '../src/drawing/checks';
import { plan, type Program, type Tree } from '../src/drawing/plan';
import { encode, LONGEST, ownShader, REGISTERS } from '../src/drawing/shaders';
import { breed } from '../tools/genome.mjs';

const red: Tree = { rgb: [1, 0, 0] };
const image = (form: Tree, light: Tree, colour: Tree): Tree => ['image', ['form', form], ['light', light], ['colour', colour]];
const codes = (p: Program): string[] => p.ops.map((o) => o.code);

/** Follow the numbers sent to the graphics card, and check that each reads what the program meant it to read. */
function follow(program: Program, first: number): void {
  const data = encode(program, first)!;
  const holds: (number | undefined)[] = [0];
  let n = 0;
  program.ops.slice(1).forEach((op, i) => {
    const [, to, place] = data.slice(n, n + 3);
    const reads = [...data.slice(n + 4, n + 8)];
    if (!op.constant) {
      expect(holds[place!]).toBe(op.place);
      op.args.forEach((id, k) => expect(holds[reads[k]!]).toBe(id));
    }
    expect(to).toBeLessThan(REGISTERS);
    holds[to!] = i + 1;
    n += 8;
  });
  expect(data[n]).toBe(-1);
  expect(holds[data[n + 1]!]).toBe(program.out);
}

describe('planning', () => {
  test('the form is worked out once, however often it is used', () => {
    const p = plan(image(['noise', 2, 7], ['relief', ['form'], 0.5, 1], ['palette', ['form'], red, red, red]));
    expect(codes(p.main).filter((c) => c === 'noise')).toHaveLength(1);
  });

  test('the form looked up elsewhere is worked out there', () => {
    const p = plan(image(['noise', 2, 7], 1, ['grey', ['at', ['form'], ['turn', ['here'], 1]]]));
    const noise = p.main.ops.find((o) => o.code === 'noise')!;
    expect(p.main.ops[noise.place]!.code).toBe('turn');
  });

  test('the inner layer is the largest below the form, seen from the same place', () => {
    const form: Tree = ['at', ['add', ['sin', ['noise', 2, 7]], ['x']], ['turn', ['here'], 1]];
    const p = plan(image(form, 1, ['grey', ['inner']]));
    const grey = p.main.ops.find((o) => o.code === 'grey')!;
    const inner = p.main.ops[grey.args[0]!]!;
    expect(inner.code).toBe('sin');
    expect(p.main.ops[inner.place]!.code).toBe('turn');
  });

  test('another type is converted in the free form', () => {
    expect(codes(plan(['free', ['add', ['here'], ['x']]]).main)).toEqual(expect.arrayContaining(['place>number', 'number>colour']));
  });

  test('pictures are drawn in order, each once', () => {
    const blurred: Tree = ['blur', ['edges', ['photo']], 0.05];
    const p = plan(['free', ['dissolve', ['look', blurred], ['look', ['draw', ['look', blurred]]], ['tone', ['photo']]]]);
    expect(p.passes.map((x) => x.kind)).toEqual(['edges', 'blur', 'draw']);
    p.passes.forEach((x, i) => 'source' in x && expect(x.source).toBeLessThanOrEqual(i));
  });

  test('a photo is painted and then drawn with a pen, each with its own settings', () => {
    const p = plan(['free', ['look', ['engraving', ['strokes', ['photo'], 0.05, 7], 0.04, 9]]]);
    expect(p.passes).toEqual([
      { kind: 'strokes', source: 0, size: 0.05, seed: 7 },
      { kind: 'engraving', source: 1, size: 0.04, seed: 9 },
    ]);
  });

  test('a picture seen from another place is drawn from there', () => {
    const p = plan(['free', ['look', ['blur', ['at', ['photo'], ['turn', ['here'], 1]], 0.05]]]);
    expect(p.passes.map((x) => x.kind)).toEqual(['draw', 'blur']);
  });

  test('a name costs nothing: what it stands for is worked out once at each place', () => {
    const named = plan(['free', ['grey', ['with', ['add', ['it'], ['at', ['it'], ['turn', ['here'], 1]]], ['noise', 2, 7]]]]);
    const spelt = plan(['free', ['grey', ['add', ['noise', 2, 7], ['at', ['noise', 2, 7], ['turn', ['here'], 1]]]]]);
    expect(named).toEqual(spelt);
  });

  test('a name inside another is its own, and stands for what it was given outside', () => {
    const named = plan(['free', ['grey', ['with', ['with', ['add', ['it'], ['x']], ['sin', ['it']]], ['y']]]]);
    expect(named).toEqual(plan(['free', ['grey', ['add', ['sin', ['y']], ['x']]]]));
  });

  test('a picture may hold a name', () => {
    const grown = (t: Tree): Tree => ['tone', ['growth', t, 1, 1]];
    expect(plan(['free', ['grey', ['with', grown(['it']), ['y']]]])).toEqual(plan(['free', ['grey', grown(['y'])]]));
  });

  test('a move is made again from where the last one ended', () => {
    const { ops } = plan(['free', ['grey', ['at', ['noise', 2, 7], ['repeat', ['turn', ['here'], 1], 3]]]]).main;
    const way: string[] = [];
    for (let id = ops.find((o) => o.code === 'noise')!.place; id; id = ops[id]!.args[0] ?? ops[id]!.place) way.push(ops[id]!.code);
    expect(way.filter((c) => c !== 'here')).toEqual(['turn', 'turn', 'turn']);
  });

  test('a move can look back to where it all began', () => {
    const p = plan(['free', ['grey', ['at', ['noise', 2, 7], ['turn', ['repeat', ['at', ['start'], ['turn', ['here'], 1]], 3], 2]]]]);
    const last = p.main.ops.filter((o) => o.code === 'turn').at(-1)!;
    expect(last.args[0]).toBe(0);
  });

  test('echoes are heard at each step, fainter each time, and add up to no more than one', () => {
    const p = plan(['free', ['grey', ['echoes', ['noise', 2, 7], ['turn', ['here'], 1], 3, 0.5]]]);
    expect(codes(p.main).filter((c) => c === 'noise')).toHaveLength(3);
    expect(codes(p.main).filter((c) => c === 'turn')).toHaveLength(2);
    expect(p.main.ops.map((o) => o.constant?.[0])).toEqual(expect.arrayContaining([1, 0.5, 0.25, 1 / 1.75]));
  });

  test('a choice blends as the eye sees it between colours, and plainly between numbers and places', () => {
    const between = (a: Tree, b: Tree): string => codes(plan(['free', ['if', ['>', ['x'], 0.5], a, b]]).main).find((c) => c.startsWith('if'))!;
    expect([between(red, { rgb: [0, 0, 1] }), between(['y'], 1), between(['here'], ['invert', ['here']])]).toEqual(['if>colour', 'if', 'if']);
  });

  test('the inner layer is never looked for inside a move', () => {
    const form: Tree = ['at', ['sin', ['x']], ['repeat', ['warp', ['here'], ['add', ['noise', 2, 7], ['noise', 2, 8]], ['noise', 2, 9]], 3]];
    expect(plan(image(form, 1, ['grey', ['inner']])).main.ops.find((o) => o.code === 'grey')!.args[0]).toBeGreaterThan(0);
    const echoed: Tree = ['echoes', ['x'], ['warp', ['here'], ['add', ['noise', 2, 7], ['noise', 2, 8]], ['noise', 2, 9]], 3, 0.5];
    const p = plan(image(echoed, 1, ['grey', ['inner']]));
    expect(p.main.ops[p.main.ops.find((o) => o.code === 'grey')!.args[0]!]!.code).toBe('x');
  });

  test('a nudged number keeps the same shader', () => {
    const at = (v: number): Tree => ['free', ['grey', ['noise', v, 7]]];
    expect(ownShader(plan(at(2)).main)).toBe(ownShader(plan(at(3)).main));
  });
});

test('every program sent to the graphics card reads the right values', () => {
  let sent = 0;
  for (const { tree } of [...breed(1500, 21), ...breed(500, 22, ['--photos', '2'])]) {
    const p = plan(tree);
    for (const program of [p.main, ...p.passes.flatMap((x) => ('program' in x ? [x.program] : []))]) {
      if (program.ops.length < LONGEST && encode(program, 3)) {
        follow(program, 3);
        sent++;
      }
    }
  }
  expect(sent).toBeGreaterThan(2000);
});

describe('checks', () => {
  const [w, h] = [48, 36];
  const paint = (f: (x: number, y: number) => number[]): Uint8Array =>
    Uint8Array.from({ length: w * h * 4 }, (_, i) => {
      const k = i >> 2;
      return i % 4 === 3 ? 255 : Math.round(255 * f((k % w) / w, Math.floor(k / w) / h)[i % 4]!);
    });
  const grey = (f: (x: number, y: number) => number): Uint8Array => paint((x, y) => Array(3).fill(f(x, y)));
  const waves = (x: number, y: number): number => 0.5 + 0.4 * Math.sin(20 * x) * Math.cos(14 * y);
  let seed = 1;
  const chance = (): number => ((seed = (seed * 48271) % 2147483647), seed / 2147483647);

  test.each([
    ['one colour', grey(() => 0.5), 'flat'],
    ['a plain gradient', grey((x) => x), 'plain'],
    ['static', grey(() => (chance() > 0.5 ? 1 : 0)), 'noisy'],
    ['nearly black', grey((x, y) => 0.18 * (waves(x, y) > 0.55 ? 1 : 0)), 'dark'],
    ['waves', grey(waves), null],
  ])('%s', (_, pixels, expected) => {
    expect(fault(measure(pixels, w, h))).toBe(expected);
  });

  test('a near copy of an image already kept is set aside, a different one is not', () => {
    const [a, b, c] = [grey(waves), grey((x, y) => waves(x, y) + 0.01), grey((x, y) => waves(y, x))].map((p) => measure(p, w, h));
    expect(fault(b!, [a!])).toBe('twin');
    expect(fault(c!, [a!])).toBeNull();
    expect(difference(a!, a!)).toBe(0);
  });
});
