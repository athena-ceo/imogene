// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What grows on an island before anyone's images do. Made by tools/world/garden.mjs.
import type { Tree } from '../drawing/plan';
import garden from './garden.json';
import type { Role } from './places';
import type { Image } from './skins';

export const WILD = Object.fromEntries(
  Object.entries(garden as unknown as Record<Role, { formula: string; tree: Tree }>).map(([role, image]) => [role, { ...image, motion: { rhythm: 'breathe', pace: 0.3, reach: 0.7 }, photos: [] } satisfies Image]),
) as unknown as Readonly<Record<Role, Image>>;
