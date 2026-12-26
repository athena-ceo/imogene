// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An image of someone's own as a skin.
import type { Pair, Picture } from '../api';
import { photoOf } from '../photo';
import { photosOf } from '../screens/Pool';
import { load } from '../studio';
import type { Named } from './wardrobe';

/** An image of one's own, with the addresses of its photos, or the photo itself if it shows one as it is. */
export type Cloth = Named & { urls: string[]; photo?: string };

export async function cloth(id: string, image: Picture & { name: string; photos: Pair }): Promise<Cloth> {
  const urls = photosOf(image.photos, [image]);
  return { id, name: image.name, formula: image.formula, tree: image.tree, urls, photo: photoOf(image), photos: await Promise.all(urls.map(load)) };
}
