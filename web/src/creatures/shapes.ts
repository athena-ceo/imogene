// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What the first bodies have in common, for those who draw them by hand.
import { type Limb, make, type Part } from './genes';

export const { part, limb, settle } = make;
export const head = (length: number, radius: number, taper: number, limbs: Limb[]) => part({ length, radius, taper, bulge: 0.15, limbs });
/** From the front of a trunk, leaning ahead, and the head at its end, level again. */
export const neck = (length: number, radius: number, taper: number, lean: number, carried: Part, curl = 0) =>
  limb({ from: 0.04, to: 0.04, around: 1, out: 1.571, lean }, part({ length, radius, taper, bulge: 0, curl: -curl, limbs: [limb({ from: 1, to: 1, around: 1, out: -1.571, lean: curl - lean - 0.2 }, carried)] }));
