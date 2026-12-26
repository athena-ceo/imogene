// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import type { Pair, Picture } from './api';

/** A photo as it is. */
export const PHOTO: Picture['tree'] = ['free', ['look', ['photo']]];
/** The photo that an image shows as it is, if that is all it does. */
export const photoOf = ({ tree, photos }: Pick<Picture, 'tree'> & { photos: Pair }): string | undefined => (JSON.stringify(tree) === JSON.stringify(PHOTO) && photos[0]) || undefined;
