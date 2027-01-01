// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Small pictures of what someone has, taken where it lives: creatures in their skins, and their island from the air. Each is
// taken once for as long as the page is open.
import { useEffect, useMemo, useState } from 'react';
import { type Beach, type Element, type Home, type Kind, elementOf, nursery, whole } from './home';

const taken = new Map<string, string>(); // by who it is and what it wears, which is all that ever changes
export const faceOf = (k: { key: string; skin: { id: string } }): string => `${k.key} ${k.skin.id}`;
/** Another land, or another image on it, makes another picture. */
export const landOf = ({ land, worn }: Beach): string =>
  JSON.stringify([land.seed, land.relief?.reduce((sum, v) => (sum * 31 + v) | 0, 7), Object.values(worn).map((w) => w.worn.formula)]);

/** The picture of one, if it was taken. */
export const pictureOf = (k: Kind): string | undefined => taken.get(faceOf(k));
/** Another screen took it, in a place that was there. */
export const pictured = (k: Kind, url: string): void => void taken.set(faceOf(k), url);

let turn = Promise.resolve(); // one after the other: each holds the graphics card

/** Take the pictures that are missing, and say when each is there. */
function take(home: Home, kinds: Kind[], land: boolean, there: () => void, gone: AbortSignal): void {
  const missing = (): Kind[] => kinds.filter((k) => !taken.has(faceOf(k)));
  const unseen = (): boolean => land && !taken.has(landOf(home.beach));
  if (!missing().length && !unseen()) return;
  turn = turn
    .then(async () => {
      if (gone.aborted) return;
      // named in full, as vite.config.ts looks for it where there is no graphics card
      const [{ portraits, LAND }, { shore }, { waters }] = await Promise.all([import('../creatures/portraits'), import('./shore'), import('./waters')]);
      // another screen may have had some taken meanwhile
      const sitters = await Promise.all(missing().map(async (k) => ({ key: faceOf(k), lives: elementOf(k), born: await nursery().ask({ kind: 'flesh', creature: whole(k, home.wardrobe) }), skin: k.skin })));
      if (gone.aborted || (!sitters.length && !unseen())) return;
      const found = (key: string, url: string): void => (taken.set(key === LAND ? landOf(home.beach) : key, url), there());
      const of = (e: Element): typeof sitters => sitters.filter((s) => s.lives === e);
      if (of('land').length || unseen()) await portraits(shore(home.beach), of('land'), found, gone, unseen());
      if (of('sea').length) await portraits(waters, of('sea'), found, gone);
    })
    .catch((e: unknown) => console.error(e)); // every screen can be read without them
}

export type Faces = { of: Record<string, string>; land?: string };

/** The portraits of these creatures by their keys, as they are taken, and the island from the air if it is wanted. While it
 * waits, for a screen that needs the graphics card, it only shows those that are there. */
export function useFaces(kinds: Kind[], home: Home | null, { land = false, waits = false } = {}): Faces {
  const [count, setCount] = useState(0);
  const all = kinds.map(faceOf).join();
  useEffect(() => {
    if (!home || waits) return;
    const gone = new AbortController();
    take(home, kinds, land, () => gone.signal.aborted || setCount((n) => n + 1), gone.signal);
    return () => gone.abort();
  }, [home, all, land, waits]); // eslint-disable-line
  return useMemo(
    () => ({ of: Object.fromEntries(kinds.flatMap((k) => (taken.has(faceOf(k)) ? [[k.key, taken.get(faceOf(k))!]] : []))), ...(home && land && { land: taken.get(landOf(home.beach)) }) }),
    [home, all, land, count], // eslint-disable-line
  );
}
