// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula being changed: its text, the tree it says and where each part of the tree stands in the text.
import type { Draft, Places, Writing } from './api';
import { COLOUR_NAMES, GENES, isSetting } from './drawing/catalogue';
import { type Call, type Tree, isCall, typeOf } from './drawing/plan';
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
  const i = takes(part).findIndex((t, k) => !isSetting(t) && typeOf((part as Call)[k + 1] as Tree) === typeOf(part));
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
  const rgb = [0, 2, 4].map((i) => +(parseInt(hex.slice(i, i + 2), 16) / 255).toPrecision(6)) as [number, number, number];
  return { text: COLOUR_NAMES[hex] ?? `#(${rgb.map((v) => +v.toFixed(3)).join(' ')})`, tree: { rgb } };
}

export const nameOf = (t: Tree): string => (typeof t === 'number' ? String(+t.toFixed(3)) : isCall(t) ? t[0] : (COLOUR_NAMES[hexOf(t.rgb)] ?? `#${hexOf(t.rgb)}`));

/** A part of an image, to be seen by itself. A place is seen by what it does to the photo. */
export function alone(tree: Tree, path: string): Tree {
  const root = tree as Call;
  const form = root[0] === 'image' ? partAt(root, '0.0')! : null;
  const whole = (t: Tree): Tree => (!isCall(t) ? t : form && (t[0] === 'form' || t[0] === 'inner') ? form : ([t[0], ...t.slice(1).map((a) => whole(a as Tree))] as Call));
  const part = whole(partAt(tree, path)!);
  const seen: Record<ReturnType<typeof typeOf>, Tree> = { number: ['grey', part], place: ['at', ['look', ['photo']], part], picture: ['look', part], colour: part };
  return ['free', seen[typeOf(part)]];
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
