// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The first bodies of those that fly, drawn by hand. How each one beats its wings was not: evolution found it.
import type { Creature, Limb, Part } from './genes';
import { head, limb, neck, part, settle } from './shapes';

const whole = (some: Partial<Creature> & Pick<Creature, 'trunk' | 'mouth'>): Creature => settle({ poise: 0, pace: 0.9, snap: 0.2, balance: 0.8, afloat: false, skin: 0, grain: 1, pupil: 0, ...some });
const eye = (radius: number, long = 0.09, out = 0.5, lean = 0, from = 0.3): Limb => limb({ from, to: from, out, lean }, part({ length: long, radius, taper: 0.95, bulge: 0, eye: true }));
const leg = (length: number, radius: number, bend: number, joints = 2) => part({ length, radius, taper: 0.5, bulge: 0, joints, bend, sway: 0.6, lift: 0.4 });
const pair = (from: number, out: number, lean: number, l: Part) => limb({ from, to: from, out, lean, against: 3.14, kind: 'leg' }, l);
/** A wing: `sweep` is how far back its tip points. */
const wing = (from: number, out: number, length: number, radius: number, more: Partial<Part> = {}, lean = 0) =>
  limb({ from, to: from, out, lean, kind: 'wing' }, part({ length, radius, taper: 0.3, bulge: 0.1, flat: 0.22, lift: 0.8, twist: 0.5, apart: 1.57, waves: 0.1, ...more }));
/** What spreads behind, flat: a tail of feathers, or a skin between the legs. */
const fan = (length: number, radius: number, taper = 1.1, lean = 1.45) => limb({ from: 1, to: 1, around: 1, out: 1.571, lean, kind: 'tail' }, part({ length, radius, taper, bulge: 0, flat: 0.22 }));

export const FLYERS: Record<string, Creature> = {
  // a gull
  breeze: whole({
    mouth: { wide: 0.5, round: 0, bite: 0 }, pupil: 1, skin: 15, grain: 1.5, air: { beat: 1.6, trim: 0.22 },
    trunk: part({ length: 0.85, radius: 0.19, taper: 0.5, bulge: 0.45, flat: 0.95, limbs: [
      neck(0.32, 0.12, 0.9, -0.95, head(0.48, 0.125, 0.16, [eye(0.06)])),
      wing(0.3, 0.2, 1.9, 0.26, { veer: -0.45, taper: 0.5, bulge: 0.3 }),
      pair(0.5, -1.15, -0.6, leg(0.62, 0.05, -0.5)),
      fan(0.55, 0.15),
    ] }),
  }),
  // Pteranodon and its like: a wing of skin, from a long finger to the thigh
  pennant: whole({
    mouth: { wide: 0.9, round: 0, bite: 0.1 }, pupil: 0, skin: 14, grain: 1.3, air: { beat: 1.3, trim: 0.3 },
    trunk: part({ length: 0.8, radius: 0.17, taper: 0.55, bulge: 0.4, flat: 1, limbs: [
      neck(0.42, 0.09, 0.85, -0.8, head(0.75, 0.095, 0.16, [eye(0.05, 0.09, 0.5, 0, 0.16), limb({ from: 0.06, to: 0.06, around: 1, out: 1.571, lean: -1.15 }, part({ length: 0.6, radius: 0.06, taper: 0.3, bulge: 0, flat: 1.6, curl: 0.3, hard: true }))]), 0.2),
      wing(0.3, 0.2, 2.2, 0.38, { veer: -0.45, taper: 0.3, bulge: 0.05 }),
      pair(0.55, -1.1, -0.45, leg(0.72, 0.055, -0.45)),
    ] }),
  }),
  // a bat, whose wings are its hands
  dusk: whole({
    mouth: { wide: 0.5, round: 0, bite: 0.9 }, pupil: 2, skin: 25, grain: 1.5, air: { beat: 2, trim: 0.3 },
    trunk: part({ length: 0.62, radius: 0.16, taper: 0.6, bulge: 0.35, flat: 1, limbs: [
      neck(0.14, 0.13, 1, -0.9, head(0.3, 0.15, 0.5, [eye(0.05, 0.09, 0.6, 0.2, 0.5), limb({ from: 0.1, to: 0.1, out: 1.05, lean: -0.1 }, part({ length: 0.4, radius: 0.1, taper: 0.3, bulge: 0.4, flat: 0.35, hard: true }))])),
      wing(0.35, 0.25, 1.65, 0.34, { veer: -0.4, taper: 0.6, bulge: 0.25, ribs: 3, ribbing: 0.16 }),
      pair(0.55, -1.1, -0.4, leg(0.42, 0.045, -0.5)),
      fan(0.4, 0.16, 0.8),
    ] }),
  }),
  // Microraptor: feathers on its legs as well
  biplane: whole({
    mouth: { wide: 0.7, round: 0, bite: 0.9 }, pupil: 1, skin: 13, grain: 1.5, air: { beat: 1.8, trim: 0.25 },
    trunk: part({ length: 0.85, radius: 0.16, taper: 0.7, bulge: 0.35, flat: 1.05, limbs: [
      neck(0.35, 0.1, 0.9, -0.8, head(0.42, 0.11, 0.45, [eye(0.055, 0.09, 0.5, 0, 0.35)])),
      wing(0.22, 0.25, 1.45, 0.25, { veer: -0.45, taper: 0.55, bulge: 0.3 }),
      wing(0.85, 0.1, 1.1, 0.21, { veer: -0.5, turn: 5.5, taper: 0.6, bulge: 0.25 }, 0.3),
      pair(0.6, -1.15, -0.25, leg(0.7, 0.05, -0.5)),
      limb({ from: 1, to: 1, around: 1, out: 1.571, lean: 1.4, kind: 'tail' }, part({ length: 1.1, radius: 0.07, taper: 1.9, bulge: 0, flat: 0.4 })),
    ] }),
  }),
  // Meganeura, the griffinfly of the coal forests
  needle: whole({
    mouth: { wide: 0.5, round: 0, bite: 0.7 }, pupil: 2, skin: 2, grain: 1.6, pace: 1, balance: 0.6, air: { beat: 2.4, trim: 0.2 }, plan: 'jointed',
    trunk: part({ length: 1.9, radius: 0.15, taper: 0.3, bulge: -0.3, flat: 1, ribs: 11, ribbing: 0.1, limbs: [
      wing(0.17, 0.5, 1.6, 0.15, { taper: 1, bulge: 0.35 }),
      wing(0.3, 0.45, 1.5, 0.19, { taper: 0.85, bulge: 0.3, turn: 5 }, 0.1),
      limb({ from: 0.1, to: 0.34, rows: 3, out: -0.7, follow: 3.14, against: 3.14, kind: 'leg' }, part({ length: 0.62, radius: 0.04, taper: 0.5, curl: -1.1, lift: 0.4, sway: 0.6 })),
      eye(0.13, 0.1, 0.55, -0.9, 0.02),
    ] }),
  }),
  // a butterfly, all wings
  flutter: whole({
    mouth: { wide: 0.1, round: 1, bite: 0 }, pupil: 2, skin: 5, grain: 1.1, pace: 0.9, balance: 0.6, air: { beat: 1.8, trim: 0.25 }, plan: 'jointed',
    trunk: part({ length: 0.85, radius: 0.09, taper: 0.5, bulge: 0.2, flat: 1, ribs: 7, ribbing: 0.1, limbs: [
      wing(0.25, 0.5, 1.15, 0.38, { taper: 1.1, bulge: 0.35, veer: 0.3 }, -0.2),
      wing(0.5, 0.4, 0.9, 0.34, { taper: 1, bulge: 0.35, veer: -0.4 }, 0.5),
      limb({ from: 0.15, to: 0.5, rows: 2, out: -0.8, follow: 3.14, against: 3.14, kind: 'leg' }, part({ length: 0.42, radius: 0.035, taper: 0.5, curl: -0.9, lift: 0.4, sway: 0.6 })),
      limb({ from: 0.02, to: 0.02, out: 1, lean: -0.9, kind: 'feeler' }, part({ length: 0.5, radius: 0.035, taper: 1.3, curl: 0.5 })),
      eye(0.06, 0.1, 0.5, -0.7, 0.04),
    ] }),
  }),
  // a bumblebee: round, and quick on small wings
  bumble: whole({
    mouth: { wide: 0.2, round: 0, bite: 0 }, pupil: 2, skin: 26, grain: 2, pace: 1, balance: 0.8, air: { beat: 5, trim: 0.3 }, plan: 'jointed',
    trunk: part({ length: 0.85, radius: 0.25, taper: 0.5, bulge: 0.55, flat: 1, ribs: 3, ribbing: 0.05, limbs: [
      wing(0.36, 0.85, 1, 0.18, { taper: 0.9, bulge: 0.35, veer: -0.1 }, 0.1),
      wing(0.48, 0.75, 0.66, 0.135, { taper: 0.9, bulge: 0.35, veer: -0.2 }, 0.45),
      limb({ from: 0.25, to: 0.6, rows: 3, out: -0.75, follow: 3.14, against: 3.14, kind: 'leg' }, part({ length: 0.42, radius: 0.05, taper: 0.6, curl: -1, lift: 0.4, sway: 0.6 })),
      limb({ from: 0.03, to: 0.03, out: 1.2, lean: -0.8, kind: 'feeler' }, part({ length: 0.26, radius: 0.03, taper: 0.9, curl: -0.6 })),
      eye(0.07, 0.07, 0.35, -0.6, 0.07),
    ] }),
  }),
  // a jellyfish of the air, as Ristroph and Childress made one
  parasol: whole({
    mouth: { wide: 0.3, round: 1, bite: 0 }, skin: 18, grain: 1.4, poise: 1.5, balance: 1, air: { beat: 2, trim: 0 }, plan: 'bell',
    trunk: part({ length: 0.32, radius: 0.14, taper: 0.7, bulge: 0.3, flat: 1, limbs: [
      limb({ from: 0.25, to: 0.25, around: 5, lean: 0.25, kind: 'wing' }, part({ length: 1.35, radius: 0.29, taper: 1.1, bulge: 0.35, flat: 0.22, curl: 0.5, lift: 1, waves: 0.1 })),
      limb({ from: 0.95, to: 0.95, around: 3, lean: 1.55, kind: 'feeler' }, part({ length: 0.6, radius: 0.04, taper: 0.5, ribs: 6, ribbing: 0.2 })),
    ] }),
  }),
};
