// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An image of someone's own as a skin.
import type { Pair, Picture } from '../api';
import { photosOf } from '../screens/Pool';
import { load } from '../studio';
import type { Named } from './wardrobe';

/** An image of one's own, with the addresses of its photos. */
export type Cloth = Named & { urls: string[] };

export async function cloth(id: string, image: Picture & { name: string; photos: Pair }): Promise<Cloth> {
  const urls = photosOf(image.photos, [image]);
  return { id, name: image.name, formula: image.formula, tree: image.tree, urls, photos: await Promise.all(urls.map(load)) };
}
