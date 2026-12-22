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
