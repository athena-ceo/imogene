// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Choosing what the island wears, from either end: a place asks for an image, an image asks for a place.
import { type ReactNode, useEffect, useRef } from 'react';
import type { Picture as Pictured } from '../api';
import { membrane, outline } from '../membrane';
import { Formula, Picture } from '../pieces';
import { useWords } from '../words';
import { type Role, imagesFor, placesFor } from '../world/places';
import type { Image } from '../world/skins';
import type { Keepsake } from './Island';

const PORTRAIT = { width: 350, height: 234 };
const SMALL = { width: 96, height: 72 };
const NONE: string[] = [];
const BEST = 3; // places proposed first

function Card({ picture, photos, name, about, onShut, children }: { picture: Pictured; photos: string[]; name: string; about: string; onShut: () => void; children: ReactNode }) {
  const t = useWords();
  return (
    <section className="card" role="dialog" aria-label={name}>
      <Picture className="portrait" tree={picture.tree} {...PORTRAIT} photos={photos} />
      <h2>{name}</h2>
      <p>{about}</p>
      {children}
      <details>
        <summary>{t.formula}</summary>
        <Formula text={picture.formula} />
      </details>
      <button className="shut" aria-label={t.island.shut} onClick={onShut}>
        ×
      </button>
    </section>
  );
}

/** What a place wears, and what else it could. */
export function PlaceCard({ role, on, wild, images, chosen, onChoose, onShut }: { role: Role; on: Keepsake | undefined; wild: Image; images: Keepsake[]; chosen: boolean; onChoose: (kept: string | null) => void; onShut: () => void }) {
  const t = useWords();
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => void row.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }), []);
  return (
    <Card picture={on ?? wild} photos={on?.urls ?? NONE} name={on ? on.name || t.untitled : t.island.unnamed} about={t.island.places[role]} onShut={onShut}>
      {images.length > 0 && (
        <>
          <h3>{t.island.wearAnother}</h3>
          <div className="wardrobe" ref={row}>
            {imagesFor(role, images).map((k) => (
              <button key={k.id} aria-pressed={k === on} onClick={() => onChoose(k.kept)}>
                <span style={{ borderRadius: outline(membrane(k.id)) }}>
                  <Picture tree={k.tree} {...SMALL} photos={k.urls} later />
                </span>
                {k.name || t.untitled}
              </button>
            ))}
          </div>
        </>
      )}
      {chosen && (
        <button className="quiet" onClick={() => onChoose(null)}>
          {t.island.proposed}
        </button>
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
