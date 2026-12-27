// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Another land for the island, by chance or from an image that was kept. It is seen before it replaces the person's.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { membrane, outline } from '../membrane';
import { Picture } from '../pieces';
import { type Shaping, go, island } from '../place';
import { useWords } from '../words';
import { anySeed } from '../world/land';
import type { Seedling } from '../world/terrain';
import type { Keepsake, Making } from '../world/garden';

const SMALL = { width: 96, height: 72 };
const MAP = 192; // dots on a side
const AFTER = 60; // milliseconds: what was chosen is seen first

type Side = 'chance' | 'image';
const SIDES: readonly Side[] = ['chance', 'image'];
const show = (reshape: Shaping): void => go(island({ reshape }), true);

/** A land seen from far above. */
function Map({ of, making }: { of: Seedling; making: Making }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false;
    const timer = setTimeout(async () => {
      const { chart } = await import('../world/chart');
      if (!gone) chart(canvas.current!, making.isle(of));
    }, AFTER);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [of, making]);
  return <canvas ref={canvas} width={MAP} height={MAP} />;
}

/** `alive` is whether animals live there now; `shown` is the land on the screen, none while it is read from an image; `from` is that image. */
export function Reshape({ alive, making, mine, shown, tried, from, images, onSettle, onShut }: { alive: boolean; making: Making; mine: Seedling; shown: Seedling | null; tried: Seedling[]; from: string | null; images: Keepsake[]; onSettle: () => void; onShut: () => void }) {
  const t = useWords();
  const say = t.island.reshape;
  const [side, setSide] = useState<Side>(from ? 'image' : 'chance'); // the one that a phone shows: it has room for one
  const rows = useRef<HTMLDivElement>(null);
  // what is shown is brought into view along its row
  useEffect(() => {
    for (const on of rows.current!.querySelectorAll<HTMLElement>('[aria-pressed=true]')) {
      const [a, b] = [on, on.parentElement!].map((e) => e.getBoundingClientRect()) as [DOMRect, DOMRect];
      if (a.left < b.left || a.right > b.right) on.parentElement!.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
    }
  }, [shown, from, side]);
  const hidden = images.some((k) => k.id === from && k.filter && k.photos.some(Boolean));
  const land = (of: Seedling, name: string, to: Shaping): ReactNode => (
    <button key={of.seed + name} aria-pressed={of === shown} onClick={() => show(to)}>
      <span className="map">
        <Map of={of} making={making} />
      </span>
      {name}
    </button>
  );
  const row = (its: Side, all: ReactNode): ReactNode => (
    <div className={its === side ? 'way' : 'way other'} role="group" aria-label={say[its]}>
      <h4>{say[its]}</h4>
      <div className="wardrobe">{all}</div>
    </div>
  );
  return (
    <section className="card reshape" role="dialog" aria-label={say.title}>
      <h2>{say.title}</h2>
      <p>{hidden ? say.photo : say.about}</p>
      {images.length > 0 && (
        <div className="sides">
          {SIDES.map((s) => (
            <button key={s} aria-pressed={s === side} onClick={() => setSide(s)}>
              {say[s]}
            </button>
          ))}
        </div>
      )}
      <div ref={rows}>
        {row(
          'chance',
          <>
            {land(mine, say.now, 'nothing')}
            <button className="chance" onClick={() => show({ seed: anySeed() })}>
              <span aria-hidden>?</span>
              {say.another}
            </button>
            {tried.map((s, i) => land(s, say.tried(tried.length - i), { seed: s.seed }))}
          </>,
        )}
        {images.length > 0 &&
          row(
            'image',
            images.toReversed().map((k) => (
              <button key={k.id} aria-pressed={k.id === from} onClick={() => show({ from: k.id })}>
                <span style={{ borderRadius: outline(membrane(k.id)) }}>
                  <Picture tree={k.tree} {...SMALL} photos={k.urls} later />
                </span>
                {k.name || t.untitled}
              </button>
            )),
          )}
      </div>
      {shown && shown !== mine && (
        <div className="foot">
          {alive && <p>{say.ends}</p>}
          <button className="go" onClick={onSettle}>
            {say.make}
          </button>
        </div>
      )}
      <button className="shut" aria-label={t.island.shut} onClick={onShut}>
        ×
      </button>
    </section>
  );
}
