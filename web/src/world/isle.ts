// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Someone's island, grown from the little that is remembered of it.
import type { Tree } from '../drawing/plan';
import { square } from '../studio';
import { lightness } from './heights';
import type { Land } from './land';
import { nature, type Nature } from './nature';
import type { Role } from './places';
import type { Image } from './skins';
import { homeland, relief, type Seedling } from './terrain';
import { wilds } from './wilds';

const DOTS = 256; // on a side of the image, as its heights are read
export type Isle = { nature: Nature; land: Land };
const risen = new WeakMap<Seedling, Isle>();

/** Its land, made once: it takes a moment. */
export function isle(of: Seedling): Isle {
  const known = risen.get(of);
  if (known) return known;
  const own = nature(of.seed);
  const made = { nature: own, land: homeland(own, of.relief) };
  risen.set(of, made);
  return made;
}

/** What grows on it before its owner's images do. */
export const wild = ({ seed }: Seedling): Record<Role, Image> => wilds(nature(seed));

/** The same island with the form of an image: its climate and its plants stay. */
export const shaped = async ({ seed }: Seedling, tree: Tree, photos: string[]): Promise<Seedling> => ({ seed, relief: relief(lightness(await square(tree, photos, DOTS), DOTS)) });
