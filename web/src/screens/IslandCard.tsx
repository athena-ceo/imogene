// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Choosing what the island wears, from either end: a place asks for an image, an image asks for a place.
import { type ReactNode, useEffect, useRef } from 'react';
import type { Picture as Pictured } from '../api';
import { membrane, outline } from '../membrane';
import { Formula, Link, Picture } from '../pieces';
import { useWords } from '../words';
import { type Role, imagesFor, placesFor } from '../world/places';
import { type Keepsake, type Own, type Wearable, isOwn, isWild } from '../world/garden';

const PORTRAIT = { width: 350, height: 234 };
const SMALL = { width: 96, height: 72 };
const BEST = 3; // places proposed first

/** What is open beside the island: an image, what wears it, and what can be done. `inside` is what it is made of. */
export function Card({ picture, photos, name, about, onShut, inside, children }: { picture: Pictured; photos: string[]; name: string; about: ReactNode; onShut: () => void; inside?: ReactNode; children: ReactNode }) {
  const t = useWords();
  return (
    <section className="card" role="dialog" aria-label={name}>
      <Picture className="portrait" tree={picture.tree} {...PORTRAIT} photos={photos} />
      <h2>{name}</h2>
      <p>{about}</p>
      {children}
      {inside ?? (
        <details>
          <summary>{t.formula}</summary>
          <Formula text={picture.formula} />
        </details>
      )}
      <button className="shut" aria-label={t.island.shut} onClick={onShut}>
        ×
      </button>
    </section>
  );
}

/** What a place wears, and what else it could: what the person kept, then Imogene's own. */
export function PlaceCard({ role, on, images, own, chosen, onChoose, onShut }: { role: Role; on: Wearable; images: Keepsake[]; own: Own[]; chosen: boolean; onChoose: (image: Keepsake | Own | null) => void; onShut: () => void }) {
  const t = useWords();
  const rows = useRef<HTMLDivElement>(null);
  // what is worn is brought into view along its row; the card itself stays at its top
  useEffect(() => {
    const worn = rows.current!.querySelector<HTMLElement>('[aria-pressed=true]');
    const row = worn?.parentElement;
    if (row) row.scrollLeft += worn.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - worn.clientWidth) / 2;
  }, []);
  const called = (image: Wearable): string => (isWild(image) ? t.island.born : isOwn(image) ? t.island.names[image.own] : image.name || t.untitled);
  const row = (title: string, all: (Keepsake | Own)[]): ReactNode => (
    <div role="group" aria-label={title}>
      <h4>{title}</h4>
      <div className="wardrobe">
        {imagesFor(role, all).map((image) => (
          <button key={image.id} aria-pressed={image === on} onClick={() => onChoose(image)}>
            <span style={{ borderRadius: outline(membrane(image.id)) }}>
              <Picture tree={image.tree} {...SMALL} photos={image.urls} later />
            </span>
            {called(image)}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <Card picture={on} photos={on.urls} name={called(on)} about={t.island.places[role]} onShut={onShut}>
      <h3>{t.island.wearAnother}</h3>
      <div ref={rows}>
        {images.length > 0 && row(t.island.yours, images)}
        {row(t.island.imogenes, own)}
      </div>
      {chosen && (
        <button className="quiet" onClick={() => onChoose(null)}>
          {t.island.proposed}
        </button>
      )}
      {!images.length && (
        <p>
          {t.island.keepSome} <Link to={{ screen: 'start' }}>{t.start}</Link>
        </p>
      )}
    </Card>
  );
}

/** Where a kept image is on the island, and where else it could go. */
export function ImageCard({ image, places, onChoose, onShut }: { image: Keepsake; places: Role[]; onChoose: (role: Role) => void; onShut: () => void }) {
  const t = useWords();
  const all = placesFor(image);
  const names = places.map((r) => t.island.places[r]).join(', ');
  const some = (title: string, roles: Role[]): ReactNode => (
    <div className="homes" role="group" aria-label={title}>
      <h4>{title}</h4>
      {roles.map((r) => (
        <button key={r} aria-pressed={places.includes(r)} onClick={() => onChoose(r)}>
          {t.island.places[r]}
        </button>
      ))}
    </div>
  );
  return (
    <Card picture={image} photos={image.urls} name={image.name || t.untitled} about={names ? t.island.on(names) : t.island.notOn} onShut={onShut}>
      <h3>{t.island.put}</h3>
      {some(t.island.best, all.slice(0, BEST))}
      {some(t.island.elsewhere, all.slice(BEST))}
    </Card>
  );
}
