// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From an expression to what the graphics card must do: a flat list of operations, and the pictures to draw first.
import { CONVERT, GENES, type Type } from './catalogue';

/** An expression as the genetic engine sends it. */
export type Tree = number | { rgb: [number, number, number] } | [string, ...Tree[]];
export type Call = [string, ...Tree[]];

export type Vec4 = [number, number, number, number];
/** One step. Its value is known by its position in the list; step 0 is the place being drawn. */
export type Op = { code: string; place: number; args: number[]; constant?: Vec4; picture?: boolean };
export type Program = { ops: Op[]; out: number };
/** What a growing picture follows, named after its gene. */
export type Law = 'growth' | 'diffusion' | 'stripes' | 'reef';
export type Pass =
  | { kind: 'draw'; program: Program }
  | { kind: 'blur'; source: number; radius: number }
  | { kind: 'edges'; source: number }
  | { kind: 'strokes' | 'engraving'; source: number; size: number; seed: number }
  | { kind: 'growth'; law: Law; program: Program; settings: number[]; seed: number; key: string };
/** Pictures are numbered from 1 in the order of `passes`; picture 0 is the photo and -1 the second one. */
export type Plan = { passes: Pass[]; main: Program };

export const isCall = (t: Tree): t is Call => Array.isArray(t);
const partOf = (image: Call, name: string): Tree => (image.slice(1) as Call[]).find((c) => c[0] === name)![1]!;

export function typeOf(t: Tree): Type {
  if (typeof t === 'number') return 'number';
  if (!isCall(t)) return 'colour';
  const gives = GENES[t[0]]?.gives;
  if (!gives) throw new Error(`Unknown gene: ${t[0]}`);
  return gives === 'T' ? typeOf(t[1]!) : gives;
}

const size = (t: Tree): number => (isCall(t) ? 1 + (t.slice(1) as Tree[]).reduce<number>((n, a) => n + size(a), 0) : 0);

/** The way to the largest layer inside a form that is not simply the form itself seen elsewhere. */
function innerPath(form: Tree): number[] {
  const path: number[] = [];
  let core = form;
  while (isCall(core) && core[0] === 'at') {
    path.push(1);
    core = core[1]!;
  }
  let best = path;
  let most = 0;
  const visit = (t: Tree, at: number[]): void => {
    if (!isCall(t)) return;
    const type = typeOf(t);
    if (type === 'picture') return;
    if (at.length > path.length && (type === 'number' || type === 'colour') && size(t) > most) {
      most = size(t);
      best = at;
    }
    t.slice(1).forEach((a, i) => visit(a as Tree, [...at, i + 1]));
  };
  visit(core, path);
  return best;
}

export function plan(expression: Tree): Plan {
  if (!isCall(expression)) throw new Error('An expression starts with image or free');
  const passes: Pass[] = [];
  const pictures = new Map<string, number>();
  const form = expression[0] === 'image' ? partOf(expression, 'form') : undefined;
  const toInner = form === undefined ? [] : innerPath(form);

  /** The number of a picture, planning whatever must be drawn before it. */
  function picture(t: Tree): number {
    if (!isCall(t) || typeOf(t) !== 'picture') return picture(['draw', t]);
    if (t[0] === 'photo') return 0;
    if (t[0] === 'photo2') return -1;
    const key = JSON.stringify(t);
    const known = pictures.get(key);
    if (known !== undefined) return known;
    let pass: Pass;
    if (t[0] === 'draw') pass = { kind: 'draw', program: program((b) => b.as(t[1]!, 0, 'colour')) };
    else if (t[0] === 'blur') pass = { kind: 'blur', source: picture(t[1]!), radius: t[2] as number };
    else if (t[0] === 'edges') pass = { kind: 'edges', source: picture(t[1]!) };
    else if (t[0] === 'strokes' || t[0] === 'engraving') pass = { kind: t[0], source: picture(t[1]!), size: t[2] as number, seed: t[3] as number };
    else if (GENES[t[0]]!.pass === 'growth') {
      const settings = t.slice(2) as number[];
      pass = { kind: 'growth', law: t[0] as Law, program: program((b) => b.as(t[1]!, 0, 'number')), seed: settings.pop()!, settings, key };
    }
    else pass = { kind: 'draw', program: program((b) => b.as(['at', ['look', t[1]!], t[2]!], 0, 'colour')) }; // a picture seen from another place
    passes.push(pass);
    pictures.set(key, passes.length);
    return passes.length;
  }

  function program(build: (b: Builder) => number): Program {
    const b = new Builder();
    const out = build(b);
    return { ops: b.ops, out };
  }

  class Builder {
    ops: Op[] = [{ code: 'start', place: 0, args: [] }];
    private known = new Map<string, number>();

    private add(op: Op): number {
      const key = JSON.stringify(op);
      let id = this.known.get(key);
      if (id === undefined) {
        id = this.ops.push(op) - 1;
        this.known.set(key, id);
      }
      return id;
    }

    private constant(constant: Vec4, picture = false): number {
      return this.add({ code: 'constant', place: 0, args: [], constant, ...(picture && { picture }) });
    }

    /** The value of `t` at a place, converted if another type is wanted. */
    as(t: Tree, place: number, want: Type): number {
      const type = typeOf(t);
      // whatever is not a picture is drawn first to become one
      if (want === 'picture' && type !== 'picture') return this.value(['draw', t], place);
      const value = this.value(t, place);
      return type === want ? value : this.convert(value, type, want, place);
    }

    private convert(value: number, from: Type, to: Type, place: number): number {
      const code = `${from}>${to}`;
      if (!CONVERT[code]) throw new Error(`No way from ${from} to ${to}`);
      return this.add({ code, place, args: [value] });
    }

    private value(t: Tree, place: number): number {
      if (typeof t === 'number') return this.constant([t, t, t, t]);
      if (!isCall(t)) return this.constant([...t.rgb, 1]);
      const [name, ...args] = t;
      if (typeOf(t) === 'picture') {
        const n = picture(t);
        return this.constant([n, n, n, n], true);
      }
      if (name === 'form') return this.as(form!, place, 'number');
      if (name === 'inner') return this.inner(form!, place, toInner);
      if (name === 'at') return this.value(args[0]!, this.as(args[1]!, place, 'place'));
      const { takes, softens } = GENES[name]!;
      const ids = args.map((a, i) => {
        if (i === softens) return this.as(['blur', args[0]!, a], place, 'colour');
        const want = takes[i]!;
        return this.as(a, place, typeof want === 'object' ? 'number' : want === 'T' ? typeOf(a) : want);
      });
      return this.add({ code: name, place, args: ids });
    }

    private inner(t: Tree, place: number, path: number[]): number {
      if (!path.length) return this.as(t, place, 'number');
      const [step, ...rest] = path;
      const call = t as Call;
      const next = call[0] === 'at' && step === 1 ? this.as(call[2]!, place, 'place') : place;
      return this.inner(call[step!] as Tree, next, rest);
    }

    /** The three parts brought together: the light falls on the colour. */
    image(whole: Call): number {
      const light = this.as(partOf(whole, 'light'), 0, 'number');
      const colour = this.as(partOf(whole, 'colour'), 0, 'colour');
      return this.add({ code: 'lit', place: 0, args: [colour, light] });
    }
  }

  const main = program((b) => (expression[0] === 'image' ? b.image(expression) : b.as(expression[1]!, 0, 'colour')));
  return { passes, main };
}
