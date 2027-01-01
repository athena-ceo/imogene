// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Choosing what is worn, from either end: a place of the island or a creature asks for an image, an image asks for a place.
import type { ReactNode } from 'react';
import { type Photo, type Picture as Pictured, photoUrl } from '../api';
import { PHOTO } from '../photo';
import { Link, Picture, PhotoButton } from '../pieces';
import { useWords } from '../words';
import { type Nature, type Role, placesFor } from '../world/places';
import { Tray } from './Menu';

export const THUMB = { width: 92, height: 74 };
const BEST = 3; // places proposed first

/** How one wears a photo as it is: one that is here already, or another. */
export type Photos = { photos: Photo[]; onPhoto: (id: string) => void; onAdd: (file: File) => void };
export type Piece = { id: string; name: string; tree: Pictured['tree']; urls: string[] };

type Props<T extends Piece> = {
  /** What is worn now, by its id, and the photo if it is one. */
  on: string | undefined;
  photo: string | undefined;
  yours: readonly T[];
  imogenes: readonly T[];
  photos: Photos;
  busy?: boolean;
  onWear: (one: T) => void;
  children?: ReactNode;
};
/** What there is to wear: what the person kept, their photos, then Imogene's own. */
export function Wardrobe<T extends Piece>({ on, photo, yours, imogenes, photos: { photos, onPhoto, onAdd }, busy, onWear, children }: Props<T>) {
  const t = useWords();
  const show = ({ tree, urls }: Pick<Piece, 'tree' | 'urls'>): ReactNode => <Picture later tree={tree} {...THUMB} photos={urls} />;
  const row = (title: string, all: readonly T[]): ReactNode => all.length > 0 && <Tray titled label={title} {...{ all, on, busy }} picture={show} onPick={onWear} />;
  return (
    <>
      {row(t.island.yours, yours)}
      {photos.length > 0 && <Tray titled label={t.photos} all={photos.map((p, n) => ({ ...p, name: '', says: t.photo(n + 1) }))} on={photo} busy={busy} picture={(p) => show({ tree: PHOTO, urls: [photoUrl(p.id)] })} onPick={(p) => onPhoto(p.id)} />}
      {row(t.island.imogenes, imogenes)}
      {children}
      <PhotoButton label={t.addPhoto} onPhoto={onAdd} />
      <Link className="quiet" to={{ screen: 'start', from: 'photo' }}>
        {t.island.fromPhoto}
      </Link>
    </>
  );
}

/** Where on the island an image could go, the best first, and where it is. */
export function Places({ of, on, onChoose }: { of: Nature; on: Role[]; onChoose: (role: Role) => void }) {
  const t = useWords();
  const all = placesFor(of);
  const some = (title: string, roles: Role[]): ReactNode => (
    <div className="homes" role="group" aria-label={title}>
      <h4>{title}</h4>
      {roles.map((r) => (
        <button type="button" key={r} aria-pressed={on.includes(r)} onClick={() => onChoose(r)}>
          {t.island.places[r]}
        </button>
      ))}
    </div>
  );
  return (
    <>
      {some(t.island.best, all.slice(0, BEST))}
      {some(t.island.elsewhere, all.slice(BEST))}
    </>
  );
}
