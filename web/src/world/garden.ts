// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What someone's island wears: what they chose, then what Imogene proposes of what they kept, then what grew with the land.
import { type Kept, type Photo, type Wearing, api } from '../api';
import { photosOf } from '../screens/Pool';
import { load, looks } from '../studio';
import { type Nature, PLACES, ROLES, type Role, isGrown, propose } from './places';
import type { Image } from './skins';
import type { Seedling } from './terrain';

/** A kept image as the island knows it. */
export type Keepsake = Kept & Nature & { urls: string[]; worn: Image };
/** One that nobody kept, known by a place that it suits: Imogene's own, or one that grew with the island. */
type Given = Nature & Pick<Image, 'formula' | 'tree'> & { id: string; urls: string[]; worn: Image };
export type Own = Given & { own: Role };
export type Wild = Given & { wild: Role };
export type Wearable = Keepsake | Own | Wild;
export const isOwn = (image: Wearable): image is Own => 'own' in image;
export const isWild = (image: Wearable): image is Wild => 'wild' in image;
export type Each<T> = Readonly<Record<Role, T>>;
/** The code that makes islands, only fetched here. */
export type Making = typeof import('./isle');
/** A garden, from the oldest image, its island, what was chosen for it, and which of the images Imogene may place there, and whether
 * animals live on it. */
export type Garden = { images: Keepsake[]; photos: Photo[]; land: Seedling; free: readonly string[]; chosen: Partial<Record<string, Wearing>>; own: Each<Own>; making: Making; alive: boolean };

/** Kept images, with what the island needs to know of them. */
export async function keepsakes(kept: Kept[]): Promise<Keepsake[]> {
  const found = kept.map((k) => ({ ...k, urls: photosOf(k.photos, [k]) }));
  const measured = await looks(found.map(({ tree, urls }) => ({ tree, photos: urls })));
  return Promise.all(
    found.map(async (k, i): Promise<Keepsake> => {
      const photos = await Promise.all(k.urls.map(load));
      return { ...k, detail: measured[i]!.detail, grown: isGrown(k.tree), worn: { formula: k.formula, tree: k.tree, motion: k.motion, photos } };
    }),
  );
}

/** `kept` is all that the person kept, the latest first. */
export async function gather(kept: Kept[]): Promise<Garden> {
  const [{ land, worn, free, alive }, photos, images, { OWN }, making] = await Promise.all([api.island(), api.photos(), keepsakes(kept.toReversed()), import('./own'), import('./isle')]);
  return { images, photos, land, free, chosen: worn, own: each((r) => ({ ...given(r, OWN[r]), own: r })), making, alive };
}
/** The same garden after something was kept, renamed or let go: what did not change is the same object, so that nothing is drawn again. */
export async function gatherAgain(was: Garden): Promise<Garden> {
  const now = await gather(await api.kept());
  const images = now.images.map((k) => {
    const old = was.images.find((o) => o.kept === k.kept);
    return !old || old.name === k.name ? (old ?? k) : { ...old, name: k.name };
  });
  return { ...now, images, own: was.own, land: now.land.seed === was.land.seed ? was.land : now.land };
}
export const each = <T,>(of: (r: Role) => T): Each<T> => Object.fromEntries(ROLES.map((r) => [r, of(r)])) as Record<Role, T>;
const given = (r: Role, worn: Image): Given => ({ ...PLACES[r], id: r, urls: [], formula: worn.formula, tree: worn.tree, worn });

/** What grew with a land. */
export function grownWild({ making }: Garden, land: Seedling): Each<Wild> {
  const grown = making.wild(land);
  return each((r) => ({ ...given(r, grown[r]), id: `wild ${land.seed} ${r}`, wild: r }));
}

/** What each place wears on a land. On another than theirs, Imogene places nothing. */
export function dress({ images, chosen, own, free, land: mine }: Garden, land: Seedling, wild: Each<Wild>): Each<Wearable> {
  const proposed = propose(land === mine ? images.filter((k) => free.includes(k.kept)) : []);
  return each((r) => {
    const its = chosen[r];
    return (its && 'own' in its ? own[its.own as Role] : images.find((k) => k.kept === its?.kept)) ?? proposed[r] ?? wild[r];
  });
}
