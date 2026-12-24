// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { useEffect, useRef, useState } from 'react';
import { type Individual, Refusal, api } from '../api';
import { type Arrival, Glide } from '../glide';
import { calm } from '../mover';
import { ShareButton, canShare } from '../sharing';
import { Formula, Link, Trouble, useSize } from '../pieces';
import { go } from '../place';
import { useWords } from '../words';
import { photosOf } from './Pool';

const LARGE = 2560; // the longer side of an image that is shared from here

type Props = {
  image: string;
  pool: string;
  chosen: string[];
  moving: boolean; // whether the images of this evolution move
  onChoose: (id: string) => void;
  onMove: (id: string) => void;
  onClose: (i: { evolution: string; generation: string }) => void;
};

export function CloseUp({ image, pool, chosen, moving, onChoose, onMove, onClose }: Props) {
  const t = useWords();
  const dialog = useRef<HTMLDialogElement>(null);
  const [field, size] = useSize<HTMLDivElement>();
  const glide = useRef<Glide>(null);
  const [here, setHere] = useState<Arrival | null>(null);
  const [lively, setLively] = useState(() => !calm()); // whether the image in the middle may move
  const [reading, setReading] = useState(false);
  const [trouble, setTrouble] = useState<Refusal | null>(null);
  const latest = useRef({ pool, onChoose, onMove });
  latest.current = { pool, onChoose, onMove };

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    const g = new Glide({
      field: field.current!,
      photos: photosOf,
      label: (i: Individual) => (i.shown === null ? t.lookCloser : t.look(i.shown + 1)),
      choice: (i) => (i.generation !== latest.current.pool ? null : i.shown === null ? t.chooseThis : t.choose(i.shown + 1)),
      choose: (id) => latest.current.onChoose(id),
      arrived: (a) => {
        setHere(a);
        latest.current.onMove(a.image.id);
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
  useEffect(() => glide.current?.stir(moving && lively), [moving, lively]);
  useEffect(() => glide.current?.resize(), [size.width, size.height]);

  const i = here?.image;
  const own = i ? photosOf(here!.photos, [i]) : [];
  const across = Math.min(LARGE, LARGE * (here?.shape ?? 1));
  const close = (): void => {
    if (!i) return;
    glide.current!.end();
    onClose(i);
  };
  const change = async (): Promise<void> => {
    try {
      await api.take(i!.id);
      go({ screen: 'playground' });
    } catch (e) {
      setTrouble(e instanceof Refusal ? e : new Refusal('unexpected'));
    }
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
        {moving && !here?.tree && <button onClick={() => setLively(!lively)}>{lively ? t.holdStill : t.letMove}</button>}
        <button aria-pressed={reading} onClick={() => setReading(!reading)}>
          {reading ? t.hideFormula : t.formula}
        </button>
        {reading && i && <button onClick={() => void change()}>{t.genes.open}</button>}
        {!!here?.ancestors && <button onClick={() => glide.current!.tree(!here.tree)}>{here.tree ? t.closeUp : t.tree}</button>}
        {i?.generation === pool && (
          <button onClick={() => onChoose(i.id)}>{chosen.includes(i.id) ? t.unchoose : t.chooseThis}</button>
        )}
        {i && <Link to={{ screen: 'keep', image: i.id }}>{t.keep}</Link>}
        {i && !here!.tree && canShare() && (
          <ShareButton key={i.id} className="" label={t.share} tree={i.tree} photos={own} size={[across, across / here!.shape]} name="Imogene" asks={own.length > 0} />
        )}
        <button onClick={close}>{t.pool}</button>
      </div>
    </dialog>
  );
}
