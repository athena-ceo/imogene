// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula laid out for reading. It is never shown as one long line.
import { COLOURS } from './drawing/catalogue';
import { isCall, type Tree } from './drawing/plan';

/** The arguments of an expression in brackets, its name first. */
function parts(text: string): string[] {
  const found: string[] = [];
  let [depth, word] = [0, ''];
  for (const c of text.slice(1, -1)) {
    if (c === ' ' && !depth) {
      found.push(word);
      word = '';
    } else {
      depth += c === '(' ? 1 : c === ')' ? -1 : 0;
      word += c;
    }
  }
  return [...found, word];
}

/** What fits in the width stays on one line; otherwise each argument has its own, two steps in. */
export function pretty(text: string, width: number, at = 0, tail = 0): string {
  if (!text.startsWith('(') || at + text.length + tail <= width) return text;
  const [name, ...args] = parts(text);
  const lines = args.map((a, i) => `\n${' '.repeat(at + 2)}${pretty(a, width, at + 2, i === args.length - 1 ? tail + 1 : 0)}`);
  return `(${name}${lines.join('')})`;
}

export type Word = { text: string; kind: 'function' | 'value' | 'number' | 'bracket' | 'space' };

/** The words of a formula, each with its own tone. */
export function words(text: string): Word[] {
  const found = text.match(/#\([^)]*\)|\(|\)|\s+|[^\s()]+/g) ?? [];
  return found.map((w, i) => {
    if (/^\s/.test(w)) return { text: w, kind: 'space' };
    if (w === '(' || w === ')') return { text: w, kind: 'bracket' };
    if (/^[#\d.-]/.test(w)) return { text: w, kind: 'number' };
    return { text: w, kind: found[i - 1] === '(' ? 'function' : 'value' };
  });
}

/** The part of the formula that a word stands in: its way, and the words it covers. The words are counted without the spaces. */
export type Standing = { path: string; from: number; to: number };

/** For each word of a formula, the part that it names, opens or closes. The ways are those of the genetic engine. */
export function standing(text: string): Standing[] {
  const all: Standing[] = [];
  const open: { part: Standing; next: number }[] = []; // the brackets that hold what comes next, and how many parts they have
  const begin = (): Standing => {
    const mother = open.at(-1);
    const path = mother ? [mother.part.path, mother.next++].filter((s) => s !== '').join('.') : '';
    return { path, from: all.length, to: all.length + 1 };
  };
  for (const { text: word, kind } of words(text)) {
    if (kind === 'space') continue;
    if (word === '(') open.push({ part: begin(), next: 0 });
    const own = kind === 'function' || kind === 'bracket' ? open.at(-1)?.part : undefined;
    all.push(own ?? begin());
    if (word === ')' && own) {
      own.to = all.length;
      open.pop();
    }
  }
  return all;
}

/** From one character to another, as words are counted: without the spaces. */
export function within(text: string, [from, to]: [number, number]): [number, number] {
  let [at, n, first, last] = [0, 0, 0, 0];
  for (const w of words(text)) {
    if (w.kind !== 'space') {
      if (at < from) first = n + 1;
      if (at < to) last = n + 1;
      n++;
    }
    at += w.text.length;
  }
  return [first, last];
}

/** The same formula on one line, without its remarks. */
export const flat = (text: string): string =>
  words(text.replace(/;[^\n]*/g, ''))
    .filter((w) => w.kind !== 'space')
    .map((w) => w.text)
    .join(' ')
    .replace(/\( /g, '(')
    .replace(/ \)/g, ')');

/** What a text says, whatever its layout. */
export const spoken = (text: string): string =>
  words(text)
    .filter((w) => w.kind !== 'space')
    .map((w) => w.text)
    .join(' ');

const solid = (text: string): number => text.replace(/\s/g, '').length;

/** Where the letters from one place to another went, in the same words laid out another way. */
export function carry(from: string, to: string, [a, b]: [number, number]): [number, number] {
  const stand = [...to.matchAll(/\S/g)].map((m) => m.index);
  const [first, last] = [solid(from.slice(0, a)), solid(from.slice(0, b))];
  return [stand[first] ?? to.length, last ? stand[last - 1]! + 1 : 0];
}

const HOLE = '\uE000'; // stands where the next word will be written

/** A formula laid out while it is written, and where the caret goes. What cannot be laid out yet is left as it is. */
export function laidOut(text: string, width: number, caret: number | null = null): { text: string; caret: number | null } {
  const same = { text, caret };
  if (!/^\s*\(/.test(text) || text.includes(';')) return same; // remarks end with their line
  let [open, around] = [0, 0]; // brackets open at the end, and where the caret is
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') open++;
    if (text[i] === ')') open--;
    if (i + 1 === caret) around = open;
    if (open < 0 || (open === 0 && text[i] === ')' && text.slice(i + 1).trim())) return same;
  }
  // a bracket opened in the middle would pull in all that follows, until it is closed
  if (open && caret !== null && text.slice(caret).trim()) return same;
  const spaced = caret !== null && /\s$/.test(text.slice(0, caret));
  const hole = spaced && around > 0 && /^(\s|\)|$)/.test(text.slice(caret));
  const whole = (hole ? text.slice(0, caret) + HOLE + text.slice(caret) : text) + ')'.repeat(open);
  const laid = pretty(flat(whole), width);
  const out = laid.slice(0, laid.length - open);
  if (caret === null) return { text: out, caret };
  if (hole) return { text: out.replace(HOLE, ''), caret: out.indexOf(HOLE) };
  const [start, end] = carry(text, out, [caret, caret]);
  return { text: out, caret: spaced ? start : end };
}

/** What a key did to a formula, laid out. The space at the start of a line is the layout's, so it is erased as one. */
export function typed(before: string, text: string, caret: number, key: string | undefined, width: number): { text: string; caret: number } {
  let [left, right] = [text.slice(0, caret), text.slice(caret)];
  if (before.length === text.length + 1 && /\s/.test(before[caret] ?? '')) {
    if (key === 'deleteContentBackward') left = left.trimEnd();
    if (key === 'deleteContentForward') right = right.trimStart();
  }
  return laidOut(left + right, width, left.length) as { text: string; caret: number };
}

/** Where one formula differs from another: the first word that does, and the one after the last. */
export function changed(text: string, other: string): [number, number] {
  const [a, b] = [text, other].map((t) => words(t).filter((w) => w.kind !== 'space').map((w) => w.text)) as [string[], string[]];
  const first = a.findIndex((w, i) => w !== b[i]);
  if (first < 0) return [0, 0];
  let end = 0;
  while (end < Math.min(a.length, b.length) - first && a.at(-1 - end) === b.at(-1 - end)) end++;
  return [first, a.length - end];
}

export type Branch = { name: string; x: number; y: number; from: Branch | null };

/** A formula as the tree it is: across, a branch stands over the middle of its own; down, one step for each generation. */
export function branches(text: string): Branch[] {
  const all: Branch[] = [];
  let leaves = 0;
  const grow = (part: string, y: number, from: Branch | null): Branch => {
    const [name, ...args] = part.startsWith('(') ? parts(part) : [part];
    const b: Branch = { name: name!, x: 0, y, from };
    all.push(b);
    const own = args.map((a) => grow(a, y + 1, b));
    b.x = own.length ? own.reduce((sum, o) => sum + o.x, 0) / own.length : leaves++;
    return b;
  };
  grow(text, 0, null);
  return all;
}

/** The tree of a formula that the genetic engine has written: the other way from `written`. */
export function treeOf(text: string): Tree {
  if (text.startsWith('(')) {
    const [name, ...args] = parts(text);
    return [name!, ...args.map(treeOf)];
  }
  if (text.startsWith('#')) return { rgb: text.slice(2, -1).split(' ').map(Number) as [number, number, number] };
  return Number.isNaN(Number(text)) ? (COLOURS[text] ?? [text]) : Number(text);
}

/** The formula of a tree, on one line, as the genetic engine reads it. */
export function written(tree: Tree): string {
  const short = (v: number): string => String(Number(v.toPrecision(6)));
  if (typeof tree === 'number') return short(tree);
  if (!isCall(tree)) return `#(${tree.rgb.map(short).join(' ')})`;
  const [name, ...args] = tree;
  return args.length ? `(${name} ${(args as Tree[]).map(written).join(' ')})` : name;
}
