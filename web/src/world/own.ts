// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Imogene's own images, which any place of an island can wear, by the place that suits each. Made by tools/world/garden.mjs.
import type { Motion } from '../drawing/motion';
import type { Tree } from '../drawing/plan';
import garden from './garden.json';
import type { Role } from './places';
import type { Image } from './skins';

/** How what is Imogene's moves. */
export const BREATHING: Motion = { rhythm: 'breathe', pace: 0.3, reach: 0.7 };

export const OWN = Object.fromEntries(
  Object.entries(garden as unknown as Record<Role, { formula: string; tree: Tree }>).map(([role, image]) => [role, { ...image, motion: BREATHING, photos: [] } satisfies Image]),
) as unknown as Readonly<Record<Role, Image>>;
