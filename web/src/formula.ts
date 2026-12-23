// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula laid out for reading. It is never shown as one long line.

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
