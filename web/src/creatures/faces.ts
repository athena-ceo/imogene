// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Small pictures of what someone has: creatures in their skins, what grows on the seabed and in the meadow, and their island from the
// air. Each is taken once for as long as the page is open. Whoever lives on land sits on the calm sand of the meadow: the patterns of
// an island are as busy as a skin, and the two are hard to tell apart in a small picture.
import { useEffect, useMemo, useState } from 'react';
import type { Living } from './menagerie';
import type { Planted } from '../rooted/garden';
import type { PatchName } from '../rooted/patches';
import { type Beach, type Home, type Kind, elementOf, nursery, whole } from './home';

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
const inTurn = (what: () => Promise<unknown>): void => void (turn = turn.then(what).then(() => undefined, (e: unknown) => console.error(e))); // every screen can be read without them

/** Take the pictures that are missing, and say when each is there. */
function take(home: Home, kinds: Kind[], land: boolean, there: () => void, gone: AbortSignal): void {
  const missing = (): Kind[] => kinds.filter((k) => !taken.has(faceOf(k)));
  const unseen = (): boolean => land && !taken.has(landOf(home.beach));
  if (!missing().length && !unseen()) return;
  inTurn(async () => {
    if (gone.aborted) return;
    // named in full, as vite.config.ts looks for it where there is no graphics card
    const [{ portraits, LAND }, { shore }, { meadow }, { waters }] = await Promise.all([import('../creatures/portraits'), import('./shore'), import('../flora/meadow'), import('./waters')]);
    // another screen may have had some taken meanwhile
    const sitters = await Promise.all(missing().map(async (k) => ({ key: faceOf(k), lives: elementOf(k), born: 'born' in k ? (k.born as Living) : await nursery().ask({ kind: 'flesh', creature: whole(k, home.wardrobe) }), skin: k.skin })));
    const found = (key: string, url: string): void => (taken.set(key === LAND ? landOf(home.beach) : key, url), there());
    for (const [where, wet] of [[meadow, false], [waters, true]] as const) {
      const some = sitters.filter((s) => (s.lives === 'sea') === wet);
      if (some.length && !gone.aborted) await portraits(where, some, found, gone);
    }
    if (unseen() && !gone.aborted) await portraits(shore(home.beach), [], found, gone, true);
  });
}

/** The same, of what grows in a garden. */
function takeRooted(where: PatchName, all: readonly Planted[], there: () => void, gone: AbortSignal): void {
  const missing = (): Planted[] => all.filter((k) => !taken.has(k.name));
  if (!missing().length) return;
  inTurn(async () => {
    if (gone.aborted || !missing().length) return;
    const [{ likenesses }, place, soil] = await Promise.all([
      import('../creatures/portraits'),
      where === 'meadow' ? import('../flora/meadow').then((m) => m.meadow) : import('./waters').then((w) => w.waters),
      where === 'meadow' ? import('../flora/lawn').then((l) => l.lawn) : import('../rooted/reef').then((r) => r.reef),
    ]);
    await likenesses(place, soil, missing(), (name, url) => (taken.set(name, url), there()), gone);
  });
}

export type Faces = { of: Record<string, string>; land?: string };

/** What was taken by now of what `all` names, and what is still missing once one may take it. */
function useTaken(all: string, ready: boolean, take: (there: () => void, gone: AbortSignal) => void): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const gone = new AbortController();
    take(() => gone.signal.aborted || setCount((n) => n + 1), gone.signal);
    return () => gone.abort();
  }, [all, ready]); // eslint-disable-line
  return count;
}

/** The portraits of these creatures by their keys, as they are taken, and the island from the air if it is wanted. While it
 * waits, for a screen that needs the graphics card, it only shows those that are there. */
export function useFaces(kinds: Kind[], home: Home | null, { land = false, waits = false } = {}): Faces {
  const all = `${kinds.map(faceOf).join()} ${land && home ? landOf(home.beach) : ''}`;
  const count = useTaken(all, !!home && !waits, (there, gone) => take(home!, kinds, land, there, gone));
  return useMemo(
    () => ({ of: Object.fromEntries(kinds.flatMap((k) => (taken.has(faceOf(k)) ? [[k.key, taken.get(faceOf(k))!]] : []))), ...(home && land && { land: taken.get(landOf(home.beach)) }) }),
    [home, all, land, count], // eslint-disable-line
  );
}

/** The same of what grows somewhere, by what tells each from every other. */
export function useLikenesses(where: PatchName | null, all: readonly Planted[]): (name: string) => string | undefined {
  useTaken(all.map((k) => k.name).join(), !!where, (there, gone) => takeRooted(where!, all, there, gone));
  return (name) => taken.get(name);
}
