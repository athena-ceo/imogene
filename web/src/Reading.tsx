// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula that a living thing carries, to read. Resting on a word, or touching it, tells what it does.
import { useMemo } from 'react';
import { pretty, standing } from './formula';
import { Toned, useColumns, useSize } from './pieces';
import { said, type Thought, type Way } from './thought';
import { useWords } from './words';

export function Reading({ thought, way, onWord }: { thought: Thought; way: Way | null; onWord: (way: Way) => void }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLPreElement>();
  const columns = useColumns(ref, width);
  const text = said(thought);
  // the words of a part are counted from none after its name, in the language of images
  const all = useMemo(() => standing(text).map((s) => ({ ...s, way: s.path ? s.path.split('.').map((k) => Number(k) + 1) : [] })), [text]);
  const its = way && all.find((s) => s.way.join() === way.join());
  return (
    <pre className="formula" ref={ref} aria-label={t.formula}>
      <Toned
        text={pretty(text, columns)}
        mark={[0, 0]}
        each={(w, n) => {
          const covered = its && n >= its.from && n < its.to && 'covered';
          if (w.kind === 'bracket') return { className: covered || undefined };
          const s = all[n]!;
          const tell = (): void => onWord(s.way);
          return { className: [covered, s === its || (its && s.way.join() === its.way.join()) ? 'told' : false].filter(Boolean).join(' '), 'data-word': n, role: 'button', tabIndex: 0, onClick: tell, onPointerEnter: (e) => e.pointerType !== 'touch' && tell(), onKeyDown: (e) => e.key === 'Enter' && tell() };
        }}
      />
    </pre>
  );
}
