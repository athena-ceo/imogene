// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { useEffect, useRef, useState } from 'react';
import { type Individual, Refusal } from '../api';
import { pretty, words } from '../formula';
import { type Arrival, Glide } from '../glide';
import { Link, Trouble, useSize } from '../pieces';
import { useWords } from '../words';
import { photosOf } from './Pool';

type Props = {
  image: string;
  pool: string;
  chosen: string[];
  onChoose: (id: string) => void;
  onMove: (id: string) => void;
  onClose: (i: { evolution: string; generation: string }) => void;
};

export function CloseUp({ image, pool, chosen, onChoose, onMove, onClose }: Props) {
  const t = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  const [field, size] = useSize<HTMLDivElement>();
  const glide = useRef<Glide>(null);
  const [here, setHere] = useState<Arrival | null>(null);
  const [reading, setReading] = useState(false);
  const [trouble, setTrouble] = useState<Refusal | null>(null);
  const move = useRef(onMove);
  move.current = onMove;

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    const g = new Glide({
      field: field.current!,
      photos: photosOf,
      label: (i: Individual) => (i.shown === null ? t.lookCloser : t.look(i.shown + 1)),
      arrived: (a) => {
        setHere(a);
        move.current(a.image.id);
      },
      failed: (e) => setTrouble(e instanceof Refusal ? e : new Refusal('unexpected')),
    });
    glide.current = g;
    void g.open(image);
    return () => g.end();
    // the address follows the close-up, not the reverse
    // eslint-disable-next-line
  }, []);
  useEffect(() => glide.current?.mark(chosen), [chosen]);
  useEffect(() => glide.current?.resize(), [size.width, size.height]);

  const i = here?.image;
  const close = (): void => {
    if (!i) return;
    glide.current!.end();
    onClose(i);
  };
  return (
    <dialog
      ref={dialog}
      className={`closeup ${reading ? 'reading' : ''}`}
      aria-label={t.lookCloser}
      onKeyDown={(e) => {
        if (glide.current?.key(e.key)) e.preventDefault();
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {reading && i && <Formula text={i.formula} />}
      <div className="field" ref={field} />
      <div className="bar">
        <span className="count">{here?.tree ? t.ancestors(here.ancestors, here.generations) : ''}</span>
        <Trouble with={trouble} />
        <button aria-pressed={reading} onClick={() => setReading(!reading)}>
          {reading ? t.hideFormula : t.formula}
        </button>
        {!!here?.ancestors && <button onClick={() => glide.current!.tree(!here.tree)}>{here.tree ? t.closeUp : t.tree}</button>}
        {i?.generation === pool && (
          <button aria-pressed={chosen.includes(i.id)} onClick={() => onChoose(i.id)}>
            {chosen.includes(i.id) ? t.chosen : t.chooseThis}
          </button>
        )}
        {i && <Link to={{ screen: 'keep', image: i.id }}>{t.keep}</Link>}
        <button onClick={close}>{t.pool}</button>
      </div>
    </dialog>
  );
}

function Formula({ text }: { text: string }) {
  const t = useWords();
  const [ref, { width }] = useSize<HTMLPreElement>();
  const [letter, setLetter] = useState(9);
  useEffect(() => {
    const g = document.createElement('canvas').getContext('2d')!;
    g.font = getComputedStyle(ref.current!).font;
    setLetter(g.measureText('0').width);
  }, [ref]);
  return (
    <pre className="formula" ref={ref} tabIndex={0} aria-label={t.formula}>
      {words(pretty(text, Math.max(20, Math.floor(width / letter)))).map((w, n) => (
        // a colour's name is underlined in that colour
        <span key={n} className={w.kind} style={w.kind === 'value' && CSS.supports('color', w.text) ? { borderBottom: `3px solid ${w.text}` } : undefined}>
          {w.text}
        </span>
      ))}
    </pre>
  );
}
