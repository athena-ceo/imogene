// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula that a living thing carries, to read. Resting on a word, or touching it, tells what it does.
import { useMemo, useState } from 'react';
import { pretty, standing } from './formula';
import { Toned, useColumns, useSize } from './pieces';
import type { Said } from './telling';
import { isCall, partAt, rounded, said, type Thought, type Way } from './thought';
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

/** The same with what the word one rests on does, below it. `seats` is what a body listens to; a mind has only the words of all. */
export function Worded({ thought, seats = {} }: { thought: Thought; seats?: Record<string, string> }) {
  const t = useWords();
  const [way, setWay] = useState<Way | null>(null);
  const rule = useMemo(() => rounded(thought), [thought]);
  const part = way && partAt(rule, way);
  const word = isCall(part ?? 0) ? (part as readonly [string])[0] : typeof part === 'string' ? part : 'number';
  return (
    <div className="worded">
      <Reading thought={rule} way={way} onWord={setWay} />
      <small role="status">{part === null ? t.menagerie.restOn : <><b>{word === 'number' ? t.menagerie.growing.number(part as number) : word}</b> {seats[word] ?? t.life.mind.about[word]}</>}</small>
    </div>
  );
}

/** A sentence about a mind, where what it senses and what it wants stand out. */
export const Told = ({ said }: { said: Said }) => said.map(({ text, tone }, k) => (tone ? <em key={k} className={`of-${tone}`}>{text}</em> : text));
