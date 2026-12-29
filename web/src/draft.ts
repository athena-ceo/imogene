// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula being changed: its text, the tree it says and where each part of the tree stands in the text.
import type { Draft, Places, Writing } from './api';
import { COLOURS, COLOUR_NAMES, GENES, MOTION, type Setting, UNSHOWN, isSetting, rgbOf } from './drawing/catalogue';
import { type Around, type Call, type Tree, holds, isCall, spelled, typeOf } from './drawing/plan';
import { carry, flat } from './formula';

/** A text that could be read. Its places are empty until the server has said where things are. */
export type Reading = { text: string; tree: Tree; places: Places };

const steps = (path: string): number[] => (path ? path.split('.').map(Number) : []);
export const takes = (t: Tree) => (isCall(t) ? (GENES[t[0]]?.takes ?? []) : []);

/** The part of a tree at the end of a way, if there is one. */
export const partAt = (tree: Tree, path: string): Tree | undefined =>
  steps(path).reduce<Tree | undefined>((t, i) => (t !== undefined && isCall(t) ? (t[i + 1] as Tree | undefined) : undefined), tree);

export function put(tree: Tree, path: string, part: Tree): Tree {
  const [i, ...rest] = steps(path);
  if (i === undefined) return part;
  return (tree as Call).map((a, k) => (k === i + 1 ? put(a as Tree, rest.join('.'), part) : a)) as Call;
}

/** The first parts of an image: what its form, light and colour hold, or the one thing it is made of. */
export const roots = (tree: Tree): string[] => ((tree as Call)[0] === 'image' ? ['0.0', '1.0', '2.0'] : ['0']);

/** The nearest part that is still there. A setting belongs to its gene. */
export function nearest(tree: Tree, path: string): string {
  for (let way = steps(path); way.length; way = way.slice(0, -1)) {
    const at = way.join('.');
    const mother = partAt(tree, way.slice(0, -1).join('.'));
    const first = roots(tree).some((r) => at === r || at.startsWith(`${r}.`));
    if (first && partAt(tree, at) !== undefined && !(mother !== undefined && isSetting(takes(mother)[way.at(-1)!] ?? 'T'))) return at;
  }
  return roots(tree)[0]!;
}

/** Put a number or a colour in place of another: the rest of the text moves along. */
export function splice(r: Reading, path: string, text: string, part: Tree): Reading | null {
  const place = r.places[path];
  if (!place) return null;
  const [from, to] = place;
  const by = text.length - (to - from);
  const moved = Object.entries(r.places).map(([p, [a, b]]) => [p, [a >= to ? a + by : a, b >= to ? b + by : b]] as const);
  return { text: r.text.slice(0, from) + text + r.text.slice(to), tree: put(r.tree, path, part), places: Object.fromEntries(moved) as Places };
}

/** The same words laid out another way: each part goes where its words went. */
export const relaid = (r: Reading, text: string): Reading => ({
  text,
  tree: r.tree,
  places: Object.fromEntries(Object.entries(r.places).map(([p, at]) => [p, carry(r.text, text, at)])),
});

/** Put a part's own part in its place. */
export function without(r: Reading, path: string, child: string): { text: string; tree: Tree } | null {
  const [outer, inner] = [r.places[path], r.places[child]];
  if (!outer || !inner) return null;
  return { text: flat(r.text.slice(0, outer[0]) + r.text.slice(...inner) + r.text.slice(outer[1])), tree: put(r.tree, path, partAt(r.tree, child)!) };
}

/** The part a gene could be taken away from around: the first that gives the same type. */
export function core(tree: Tree, path: string): string | null {
  const part = partAt(tree, path)!;
  // what holds a name, or looks back to where a move began, means nothing without what is around it
  const bound = (own: Tree, k: number): boolean => (isCall(part) && part[0] === 'with' && k === 0 && holds(own, 'it')) || (isCall(part) && GENES[part[0]]?.repeats === k && holds(own, 'start'));
  const i = takes(part).findIndex((t, k) => {
    const own = (part as Call)[k + 1] as Tree;
    return !isSetting(t) && typeOf(own) === typeOf(part) && !bound(own, k);
  });
  return i < 0 ? null : `${path}.${i}`;
}

/** The part of a text where the caret is. */
export function partUnder({ tree, places }: Reading, caret: number): string {
  const holding = Object.entries(places).filter(([, [a, b]]) => caret >= a && caret <= b);
  const [path] = holding.reduce((deep, p) => (steps(p[0]).length > steps(deep[0]).length ? p : deep), ['', [0, 0]] as (typeof holding)[number]);
  return nearest(tree, path);
}

export const hexOf = (rgb: number[]): string => rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

/** A colour chosen by eye, by its name if it has one. */
export function colourOf(hex: string): { text: string; tree: Tree } {
  const rgb = rgbOf(hex);
  return { text: COLOUR_NAMES[hex] ?? `#(${rgb.map((v) => +v.toFixed(3)).join(' ')})`, tree: { rgb } };
}

export const nameOf = (t: Tree): string => (typeof t === 'number' ? String(+t.toFixed(3)) : isCall(t) ? t[0] : (COLOUR_NAMES[hexOf(t.rgb)] ?? `#${hexOf(t.rgb)}`));

/** A part of an image, to be seen by itself. A place is seen by what it does to the photo. */
export function alone(tree: Tree, path: string): Tree {
  const root = tree as Call;
  const form = root[0] === 'image' ? partAt(root, '0.0')! : null;
  const whole = (t: Tree): Tree => (!isCall(t) ? t : form && (t[0] === 'form' || t[0] === 'inner') ? form : ([t[0], ...t.slice(1).map((a) => whole(a as Tree))] as Call));
  // a name stands for what it was given to, and a move is seen as it is made for the first time
  const around: Around = { start: ['here'] };
  steps(path).forEach((i, k, all) => {
    const mother = partAt(tree, all.slice(0, k).join('.')) as Call;
    if (mother[0] === 'with' && i === 0) around.it = spelled(mother[2]!, around);
  });
  const part = whole(spelled(partAt(tree, path)!, around));
  const seen: Record<ReturnType<typeof typeOf>, Tree> = { number: ['grey', part], truth: ['grey', part], place: ['at', ['look', ['photo']], part], picture: ['look', part], colour: part };
  return ['free', seen[typeOf(part)]];
}

/** The colour nearest to this one that has a name, unless this one has its own. */
export function nearColour(rgb: number[]): string | null {
  if (COLOUR_NAMES[hexOf(rgb)]) return null;
  const far = (name: string): number => Math.hypot(...COLOURS[name]!.rgb.map((v, i) => v - rgb[i]!));
  return Object.keys(COLOURS).reduce((best, name) => (far(name) < far(best) ? name : best));
}

const LAYERS = ['form', 'light', 'colour', 'motion'] as const;
/** What stands for a whole image or a whole layer of it. */
export type Layer = 'image' | 'free' | (typeof LAYERS)[number];

/** What a word of a formula stands for, to be told to whoever asks: with a picture of what it gives there, and of what it is given. */
export type Meaning =
  | { kind: 'layer'; layer: Layer; gives: Tree | null }
  | { kind: 'gene'; gene: string; page: boolean; gives: Tree; own: Tree[] }
  | { kind: 'rhythm'; rhythm: string }
  | { kind: 'pace' | 'reach' }
  | { kind: 'colour'; rgb: number[]; near: string | null }
  | { kind: 'value'; value: number }
  | { kind: 'setting'; setting: Setting; gene: string; tries: { value: number; gives: Tree }[]; at: number }; // what other values would give; `at` is the one it has

// what only hands a value on shows the same picture as what it is given
const CONVERTERS = new Set(['draw', 'grey', 'tone']);
const SEEDS = 3; // shown of a pattern, its own first

export function meaning(tree: Tree, path: string): Meaning {
  const part = partAt(tree, path)!;
  const way = steps(path);
  const image = isCall(tree) && tree[0] === 'image';
  if (!way.length && isCall(part)) return { kind: 'layer', layer: image ? 'image' : 'free', gives: tree };
  if (image && way.length === 1) {
    const layer = LAYERS[way[0]!]!;
    return { kind: 'layer', layer, gives: layer === 'motion' ? null : alone(tree, `${path}.0`) };
  }
  if (image && LAYERS[way[0]!] === 'motion') return isCall(part) ? { kind: 'rhythm', rhythm: part[0] } : { kind: MOTION.takes[way.at(-1)!]!.name as 'pace' | 'reach' };
  if (isCall(part)) {
    const own = CONVERTERS.has(part[0]) ? [] : takes(part).flatMap((t, i) => (isSetting(t) ? [] : [`${path}.${i}`]));
    const seen = (at: string): Tree => (isCall(partAt(tree, at)!) ? alone(tree, at) : partAt(tree, at)!);
    return { kind: 'gene', gene: part[0], page: !UNSHOWN.has(part[0]), gives: alone(tree, path), own: own.map(seen) };
  }
  if (typeof part !== 'number') return { kind: 'colour', rgb: part.rgb, near: nearColour(part.rgb) };
  const mother = way.slice(0, -1).join('.');
  const setting = takes(partAt(tree, mother)!)[way.at(-1)!];
  if (!setting || !isSetting(setting)) return { kind: 'value', value: part };
  const { min, max, seed } = setting;
  const values = seed ? Array.from({ length: SEEDS }, (_, i) => part + i) : [...new Set([min, part, max])];
  return { kind: 'setting', setting, gene: (partAt(tree, mother) as Call)[0], tries: values.map((value) => ({ value, gives: alone(put(tree, path, value), mother) })), at: values.indexOf(part) };
}

export type Twig = { path: string; tree: Tree; x: number; y: number; from: Twig | null };

/** The tree lying on its side: each part one step to the right of what holds it, at the middle of its own. */
export function twigs(tree: Tree): Twig[] {
  const all: Twig[] = [];
  let rows = 0;
  const grow = (path: string, x: number, from: Twig | null): Twig => {
    const part = partAt(tree, path)!;
    const twig: Twig = { path, tree: part, x, y: 0, from };
    all.push(twig);
    const own = takes(part).flatMap((t, i) => (isSetting(t) ? [] : [grow(`${path}.${i}`, x + 1, twig)]));
    twig.y = own.length ? (own[0]!.y + own.at(-1)!.y) / 2 : rows++;
    return twig;
  };
  for (const r of roots(tree)) {
    grow(r, 0, null);
    rows += 0.4;
  }
  return all;
}

/** Sends what is written, one request at a time and always the latest, so that answers cannot cross. */
export class Saver {
  private next: Writing | null = null;
  private running: Promise<void> | null = null;

  constructor(
    private send: (w: Writing) => Promise<Draft>,
    private answered: (d: Draft) => void,
    private failed: (e: unknown) => void,
  ) {}

  put(w: Writing): void {
    this.next = { ...w, step: w.step || !!this.next?.step };
    this.running ??= this.run();
  }

  /** Once everything has been sent. */
  idle = (): Promise<void> => this.running ?? Promise.resolve();

  private async run(): Promise<void> {
    try {
      while (this.next) {
        const w = this.next;
        this.next = null;
        const d = await this.send(w);
        if (!this.next) this.answered(d);
      }
    } catch (e) {
      this.failed(e);
    } finally {
      this.running = null;
    }
  }
}
