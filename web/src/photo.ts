// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import type { Pair, Picture } from './api';

/** A photo as it is. */
export const PHOTO: Picture['tree'] = ['free', ['look', ['photo']]];
export const asIs = (tree: Picture['tree']): boolean => JSON.stringify(tree) === JSON.stringify(PHOTO);
/** The photo that an image shows as it is, if that is all it does. */
export const photoOf = ({ tree, photos }: Pick<Picture, 'tree'> & { photos: Pair }): string | undefined => (asIs(tree) && photos[0]) || undefined;
