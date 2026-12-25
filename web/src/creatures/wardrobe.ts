// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What creatures can wear. Nothing here draws.
import type { Photo } from '../drawing/engine';
import type { Tree } from '../drawing/plan';
import skins from './skins.json';

/** An image to wear. Two may have the same name, but not the same `id`. */
export type Named = { id: string; name: string; formula: string; tree: Tree; photos: readonly Photo[] };
/** Imogene's own. */
export const SKINS: readonly Named[] = (skins as unknown as Omit<Named, 'id' | 'photos'>[]).map((s) => ({ ...s, id: s.name, photos: [] }));
