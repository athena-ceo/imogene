// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The bodies the menagerie begins with. They were drawn by hand, as one curates the ancestors of a garden; how each
// one moves was not: it was found by evolution, in tools/creatures.
import { type Creature, make } from './genes';

const { part, limb, settle } = make;
const whole = (some: Partial<Creature> & Pick<Creature, 'trunk' | 'mouth'>): Creature => settle({ poise: 0, pace: 0.7, snap: 0.3, balance: 0, afloat: true, skin: 0, grain: 1, pupil: 0, ...some });
const eye = (radius: number, long = 0.15, out = 0.7, lean = -0.5, from = 0.05) => limb({ from, to: from, out, lean }, part({ length: long, radius, taper: 0.95, bulge: 0, eye: true }));

type Limb = ReturnType<typeof limb>;
const head = (length: number, radius: number, taper: number, limbs: Limb[]) => part({ length, radius, taper, bulge: 0.15, limbs });
/** From the front of a trunk, leaning ahead, and the head at its end, level again. */
const neck = (length: number, radius: number, taper: number, lean: number, carried: ReturnType<typeof part>, curl = 0) =>
  limb({ from: 0.04, to: 0.04, around: 1, out: 1.571, lean }, part({ length, radius, taper, bulge: 0, curl: -curl, limbs: [limb({ from: 1, to: 1, around: 1, out: -1.571, lean: curl - lean - 0.2 }, carried)] }));
const tail = (length: number, radius: number, taper: number, lean: number, curl = 0) => limb({ from: 1, to: 1, around: 1, out: 1.571, lean }, part({ length, radius, taper, bulge: 0, curl, sway: 0.4, waves: 0.3 }));
const leg = (length: number, radius: number, bend: number, joints = 2) => part({ length, radius, taper: 0.5, bulge: 0, joints, bend, sway: 0.7, lift: 0.5 });
const legs = (fore: ReturnType<typeof part>, hind: ReturnType<typeof part>): Limb[] => [limb({ from: 0.12, to: 0.12, out: -1.2, against: 3.14 }, fore), limb({ from: 0.88, to: 0.88, out: -1.2, follow: 0, against: 3.14 }, { ...hind, turn: 3.14 })];

/** A blade along the middle, above or below. */
const fin1 = (from: number, out: number, lean: number, length: number, radius: number): Limb => limb({ from, to: from, around: 1, out, lean, kind: 'fin' }, part({ length, radius: radius * 0.42, taper: 0.35, bulge: 0.3, flat: 4 }));

/** The animals of the past that some of them remember, and where to read about each. */
export const AFTER: Record<string, { name: string; link: string }> = {
  Reverie: { name: 'Hallucigenia', link: 'https://burgess-shale.rom.on.ca/fossils/hallucigenia-sparsa/' },
  Quintet: { name: 'Opabinia', link: 'https://burgess-shale.rom.on.ca/fossils/opabinia-regalis/' },
  Halberd: { name: 'Wiwaxia', link: 'https://burgess-shale.rom.on.ca/fossils/wiwaxia-corrugata/' },
  Hundred: { name: 'Arthropleura', link: 'https://www.nhm.ac.uk/discover/news/2024/october/largest-ever-millipede-head-revealed.html' },
  Paddler: { name: 'Plesiosaurus', link: 'https://en.wikipedia.org/wiki/Plesiosaurus' },
  Sail: { name: 'Dimetrodon', link: 'https://en.wikipedia.org/wiki/Dimetrodon' },
  Wader: { name: 'Tiktaalik', link: 'https://en.wikipedia.org/wiki/Tiktaalik' },
  Longneck: { name: 'Diplodocus', link: 'https://en.wikipedia.org/wiki/Diplodocus' },
  Stalker: { name: 'Tyrannosaurus', link: 'https://en.wikipedia.org/wiki/Tyrannosaurus' },
  Tusker: { name: 'Mammuthus', link: 'https://en.wikipedia.org/wiki/Mammoth' },
  Slither: { name: 'Titanoboa', link: 'https://en.wikipedia.org/wiki/Titanoboa' },
};

export const FIRST: Record<string, Creature> = {
  // ---- on land. Their bodies remember the Cambrian seas and the first forests, as the design document tells.
  // Hallucigenia: soft legs below, spines above
  reverie: whole({
    mouth: { wide: 0.3, round: 0, bite: 0.1 }, pupil: 1, skin: 15, grain: 2, afloat: false, pace: 0.8,
    trunk: part({ length: 2.9, radius: 0.2, taper: 0.5, bulge: 0.25, flat: 1.05, ribs: 12, ribbing: 0.08, limbs: [
      limb({ from: 0.18, to: 0.9, rows: 6, out: -0.55, shrink: 0.9, follow: 1, against: 3.14 }, part({ length: 1, radius: 0.095, taper: 0.5, bulge: 0.1, curl: -0.7, lift: 0.4, sway: 0.7 })),
      limb({ from: 0.18, to: 0.9, rows: 6, out: 1.15, lean: 0.15, shrink: 0.8 }, part({ length: 1.05, radius: 0.085, taper: 0.1, bulge: 0, curl: 0.35, hard: true })),
      eye(0.07),
    ] }),
  }),
  // Opabinia: five eyes, and a trunk to feel with
  quintet: whole({
    mouth: { wide: 0.4, round: 0, bite: 0.2 }, pupil: 2, skin: 12, grain: 1.7, afloat: false, pace: 0.8,
    trunk: part({ length: 2.3, radius: 0.3, taper: 0.35, bulge: 0.35, flat: 0.75, ribs: 9, ribbing: 0.12, limbs: [
      limb({ from: 0.15, to: 0.85, rows: 5, out: 0.1, shrink: 0.75, follow: 1, against: 3.14 }, part({ length: 1.05, radius: 0.15, taper: 0.35, bulge: 0.3, flat: 0.5, curl: -1.7, lift: 0.5, sway: 0.7 })),
      limb({ from: 0, to: 0, around: 1, out: -0.4, lean: -1.4 }, part({ length: 1.5, radius: 0.085, taper: 0.7, curl: -1.2, ribs: 9, ribbing: 0.15, sway: 0.7, lift: 0.4, waves: 0.4 })),
      limb({ from: 0.1, to: 0.1, around: 1, out: 1.571, lean: -0.5 }, part({ length: 0.42, radius: 0.1, taper: 0.9, bulge: 0, eye: true })),
      limb({ from: 0.1, to: 0.1, out: 0.95, lean: -0.7 }, part({ length: 0.4, radius: 0.095, taper: 0.9, bulge: 0, eye: true })),
      limb({ from: 0.18, to: 0.18, out: 0.7, lean: 0.1 }, part({ length: 0.38, radius: 0.085, taper: 0.9, bulge: 0, eye: true })),
    ] }),
  }),
  // Wiwaxia: small feet under a coat of blades
  halberd: whole({
    mouth: { wide: 0.5, round: 1, bite: 0.4 }, skin: 13, grain: 1.5, afloat: false, pace: 0.7,
    trunk: part({ length: 2.3, radius: 0.46, taper: 0.5, bulge: 0.4, flat: 0.45, reach: 0.1, waves: 1.1, limbs: [
      limb({ from: 0.2, to: 0.85, rows: 5, out: 1.1, lean: 0.5, shrink: 0.75 }, part({ length: 0.95, radius: 0.1, taper: 0.12, bulge: 0.3, flat: 0.4, curl: 0.4, hard: true })),
      limb({ from: 0.12, to: 0.92, rows: 5, out: -0.25, shrink: 0.8, follow: 1.2, against: 3.14 }, part({ length: 0.62, radius: 0.13, taper: 0.6, bulge: 0.2, curl: -0.8, lift: 0.4, sway: 0.7 })),
      eye(0.07, 0.4, 0.6, -0.8),
    ] }),
  }),
  // Arthropleura, of the coal forests: broad plates and many legs
  hundred: whole({
    mouth: { wide: 0.6, round: 0, bite: 0.3 }, pupil: 2, skin: 6, grain: 2.6, afloat: false, pace: 0.8,
    trunk: part({ length: 3.2, radius: 0.34, taper: 0.5, bulge: 0.35, flat: 0.5, ribs: 11, ribbing: 0.16, limbs: [
      limb({ from: 0.1, to: 0.95, rows: 7, out: 0.1, shrink: 0.75, follow: 1, against: 3.14 }, part({ length: 1, radius: 0.09, taper: 0.45, curl: -1.9, lift: 0.6, sway: 0.8 })),
      limb({ from: 0, to: 0, out: 0.5, lean: -0.8 }, part({ length: 0.95, radius: 0.045, taper: 0.4, curl: 1, sway: 0.4, waves: 0.4 })),
      eye(0.09, 0.15, 0.9, -0.4),
    ] }),
  }),
  // a round body on tall legs, eyes held high
  strider: whole({
    mouth: { wide: 0.5, round: 0, bite: 0.6 }, pupil: 1, skin: 10, grain: 1.8, afloat: false, pace: 0.8,
    trunk: part({ length: 0.95, radius: 0.36, taper: 0.7, bulge: 0.35, flat: 0.8, limbs: [
      limb({ from: 0.15, to: 0.9, rows: 3, out: 0.45, shrink: 0.95, follow: 3.14, against: 3.14 }, part({ length: 1.6, radius: 0.1, taper: 0.35, bulge: 0.1, curl: -2.3, lift: 0.5, sway: 0.7 })),
      limb({ from: 0.02, to: 0.02, out: -0.1, lean: -0.8 }, part({ length: 0.8, radius: 0.12, taper: 0.7, bulge: 0.7, veer: 1.1, curl: 0.4, sway: 0.3 })),
      eye(0.085, 0.65, 0.9, -0.5),
    ] }),
  }),
  // a shell carried on a soft foot
  carrier: whole({
    mouth: { wide: 0.7, round: 0, bite: 0 }, pupil: 2, skin: 1, afloat: false, pace: 0.6, grain: 1.7,
    trunk: part({ length: 2.1, radius: 0.27, taper: 0.25, bulge: 0.35, flat: 0.62, reach: 0.25, waves: -1.2, limbs: [
      limb({ from: 0.45, to: 0.45, around: 1, out: 1.571, lean: 0.1 }, part({ length: 2.7, radius: 0.42, taper: 0.1, bulge: 0, curl: 11, ribs: 13, ribbing: 0.1, hard: true })),
      limb({ from: 0.1, to: 0.1, out: -0.2, lean: -0.8 }, part({ length: 0.5, radius: 0.06, taper: 0.5 })),
      eye(0.07, 0.55, 1, -0.5),
    ] }),
  }),
  // Dimetrodon, long before the dinosaurs: a sail held up by spines
  sail: whole({
    mouth: { wide: 1, round: 0, bite: 1 }, pupil: 1, skin: 14, grain: 1.6, afloat: false, pace: 0.8,
    trunk: part({ length: 3.1, radius: 0.27, taper: 0.12, bulge: 0.55, flat: 1, sway: 0.4, waves: 0.6, limbs: [
      limb({ from: 0.2, to: 0.62, rows: 6, around: 1, out: 1.571, lean: 0.12, shrink: 0.75 }, part({ length: 1.25, radius: 0.1, taper: 0.35, bulge: 0.35, flat: 1.8, hard: true })),
      limb({ from: 0.2, to: 0.6, rows: 2, out: -0.1, follow: 3.14, against: 3.14 }, part({ length: 0.95, radius: 0.13, taper: 0.6, bulge: 0.1, curl: -1.5, lift: 0.5, sway: 0.8 })),
      eye(0.07, 0.15, 0.8, -0.3),
    ] }),
  }),
  // Tiktaalik, a fish with shoulders, on its way out of the water
  wader: whole({
    mouth: { wide: 1, round: 0, bite: 0.75 }, pupil: 1, skin: 7, grain: 2, afloat: false, pace: 0.7,
    trunk: part({ length: 3, radius: 0.33, taper: 0.1, bulge: 0.3, flat: 0.62, sway: 0.8, waves: 0.7, limbs: [
      limb({ from: 0.22, to: 0.22, out: -0.05, against: 3.14 }, part({ length: 1, radius: 0.17, taper: 0.9, bulge: 0.1, flat: 0.45, curl: -1.1, veer: 0.4, lift: 0.8, sway: 1 })),
      limb({ from: 0.6, to: 0.6, out: -0.05, follow: 1.5, against: 3.14 }, part({ length: 0.7, radius: 0.12, taper: 0.8, flat: 0.45, curl: -1, veer: 0.4, lift: 0.6, sway: 0.8 })),
      eye(0.08, 0.15, 1.1, -0.2, 0.07),
    ] }),
  }),
  // a small one, that lives in company
  pip: whole({
    mouth: { wide: 0.45, round: 0, bite: 0 }, pupil: 2, skin: 20, grain: 0.8, afloat: false, pace: 1.1,
    trunk: part({ length: 1, radius: 0.17, taper: 0.55, bulge: 0.5, flat: 0.85, limbs: [
      limb({ from: 0.15, to: 0.85, rows: 3, out: 0, follow: 3.14, against: 3.14 }, part({ length: 0.62, radius: 0.065, taper: 0.5, curl: -1.6, lift: 0.5, sway: 0.7 })),
      limb({ from: 1, to: 1, around: 1, out: 1.2, lean: 1 }, part({ length: 0.5, radius: 0.07, taper: 0.3, curl: 1.4, sway: 0.4 })),
      eye(0.065, 0.32, 1, -0.4),
    ] }),
  }),
  // ---- with a spine: a head on a neck, a tail, and legs with knees
  // a grazer on slender legs, with horns
  antler: whole({
    mouth: { wide: 0.35, round: 0, bite: 0 }, pupil: 1, skin: 3, grain: 1.2, afloat: false, balance: 0.7, pace: 0.9,
    trunk: part({ length: 1.5, radius: 0.3, taper: 0.9, bulge: 0.12, flat: 1.15, limbs: [
      neck(1, 0.17, 0.62, -0.6, head(0.62, 0.175, 0.5, [
        eye(0.077, 0.09, 0.35, 0, 0.32),
        limb({ from: 0.05, to: 0.05, out: 1.1, lean: -0.7 }, part({ length: 0.8, radius: 0.075, taper: 0.4, bulge: 0, curl: 1.2, ribs: 8, ribbing: 0.12, hard: true })),
        limb({ from: 0.02, to: 0.02, out: 0.35, lean: -0.6 }, part({ length: 0.3, radius: 0.07, taper: 0.3, bulge: 0.4, flat: 0.35, hard: true })),
      ])),
      ...legs(leg(1.25, 0.135, 0.25), leg(1.3, 0.16, -0.5)),
      tail(0.45, 0.07, 0.5, 0.6),
    ] }),
  }),
  // Diplodocus, or one of its cousins
  longneck: whole({
    mouth: { wide: 0.6, round: 0, bite: 0 }, pupil: 2, skin: 7, grain: 1.5, afloat: false, balance: 0.7, pace: 0.6,
    trunk: part({ length: 1.7, radius: 0.5, taper: 0.9, bulge: 0.25, flat: 1.1, limbs: [
      neck(2.5, 0.27, 0.45, -0.6, head(0.55, 0.16, 0.65, [eye(0.063, 0.09, 0.4, 0, 0.35)]), 0.35),
      ...legs(leg(1.6, 0.26, 0.15, 1), leg(1.6, 0.28, -0.2, 1)),
      tail(2.5, 0.3, 0.1, 1.3),
    ] }),
  }),
  // the great hunters on two legs, a tail to balance a head
  stalker: whole({
    mouth: { wide: 1, round: 0, bite: 1 }, skin: 14, grain: 1.5, afloat: false, balance: 0.7, pace: 0.8,
    trunk: part({ length: 1.3, radius: 0.33, taper: 0.95, bulge: 0.15, flat: 1.15, limbs: [
      neck(0.6, 0.23, 0.9, -0.75, head(0.95, 0.24, 0.55, [eye(0.077, 0.09, 0.6, 0, 0.25)])),
      limb({ from: 0.1, to: 0.1, out: -0.7, lean: -0.6 }, part({ length: 0.45, radius: 0.065, taper: 0.5, joints: 1, bend: 1.2, sway: 0.3 })),
      limb({ from: 0.45, to: 0.45, out: -1.1, lean: -0.3, against: 3.14 }, leg(1.75, 0.22, -0.8)),
      tail(2, 0.3, 0.12, 1.35),
    ] }),
  }),
  // a tortoise
  dome: whole({
    mouth: { wide: 0.5, round: 0, bite: 0.05 }, pupil: 2, skin: 1, grain: 1.6, afloat: false, balance: 0.7, pace: 0.6,
    trunk: part({ length: 1.35, radius: 0.36, taper: 0.9, bulge: 0.35, flat: 0.55, limbs: [
      limb({ from: 0.5, to: 0.5, around: 1, out: 1.571 }, part({ length: 0.62, radius: 0.6, taper: 0.42, bulge: 0.12, flat: 1.15, hard: true })),
      neck(0.75, 0.13, 0.9, -0.85, head(0.42, 0.17, 0.65, [eye(0.063, 0.09, 0.5, 0, 0.35)]), 0.2),
      limb({ from: 0.05, to: 0.95, rows: 2, out: -0.6, follow: 3.14, against: 3.14 }, part({ length: 0.75, radius: 0.15, taper: 0.8, bulge: 0, curl: -0.8, sway: 0.8, lift: 0.3 })),
      tail(0.4, 0.09, 0.2, 1.3),
    ] }),
  }),
  // a frog
  hopper: whole({
    mouth: { wide: 1, round: 0, bite: 0 }, pupil: 1, skin: 5, grain: 1.3, afloat: false, balance: 0.7, pace: 0.8, poise: 0.3,
    trunk: part({ length: 1.05, radius: 0.4, taper: 0.5, bulge: 0.2, flat: 0.7, limbs: [
      eye(0.132, 0.09, 0.95, -0.1, 0.12),
      limb({ from: 0.25, to: 0.25, out: -0.7, lean: -0.2, against: 3.14 }, part({ length: 0.75, radius: 0.09, taper: 0.7, joints: 1, bend: 0.7, curl: -0.5, sway: 0.6, lift: 0.2 })),
      limb({ from: 0.92, to: 0.92, out: -0.2, lean: -0.6, against: 3.14 }, part({ length: 1.9, radius: 0.16, taper: 0.35, joints: 2, bend: -2.1, curl: -0.9, sway: 0.8, lift: 0.2 })),
    ] }),
  }),
  // a lizard
  basker: whole({
    mouth: { wide: 0.75, round: 0, bite: 0.5 }, skin: 11, grain: 1.8, afloat: false, balance: 0.6, pace: 0.9,
    trunk: part({ length: 1.7, radius: 0.2, taper: 0.85, bulge: 0.35, flat: 0.8, sway: 0.4, waves: 0.5, limbs: [
      neck(0.4, 0.16, 0.95, -1, head(0.55, 0.19, 0.45, [eye(0.07, 0.09, 0.7, 0, 0.3)]), 0.2),
      limb({ from: 0.08, to: 0.92, rows: 2, out: 0.1, follow: 3.14, against: 3.14 }, part({ length: 1.05, radius: 0.13, taper: 0.7, bulge: 0, curl: -1.8, sway: 0.8, lift: 0.4 })),
      tail(2.3, 0.17, 0.08, 1.4),
    ] }),
  }),
  // a mammoth
  tusker: whole({
    mouth: { wide: 0.3, round: 0, bite: 0.05 }, pupil: 2, skin: 9, grain: 1.2, afloat: false, balance: 0.7, pace: 0.6,
    trunk: part({ length: 1.45, radius: 0.55, taper: 0.8, bulge: 0.2, flat: 1.15, limbs: [
      neck(0.45, 0.36, 0.95, -0.7, head(0.6, 0.38, 0.6, [
        eye(0.08, 0.16, 0.3, 0, 0.5),
        limb({ from: 1, to: 1, around: 1, out: 1.571, lean: 1 }, part({ length: 1.5, radius: 0.15, taper: 0.45, bulge: 0, ribs: 10, ribbing: 0.08, curl: 1.4, sway: 0.4, lift: 0.3, waves: 0.4 })),
        limb({ from: 0.9, to: 0.9, out: -0.3, lean: 0.8 }, part({ length: 1, radius: 0.095, taper: 0.4, bulge: 0, curl: 1.6, hard: true })),
        limb({ from: 0.2, to: 0.2, out: 0.35, lean: -0.5 }, part({ length: 0.6, radius: 0.24, taper: 0.7, bulge: 0.4, flat: 0.25, sway: 0.3 })),
      ])),
      ...legs(leg(1.25, 0.21, 0.12, 1), leg(1.2, 0.22, -0.2, 1)),
      tail(0.6, 0.06, 0.6, 0.4),
    ] }),
  }),
  // the great birds that could not fly
  strutter: whole({
    mouth: { wide: 0.75, round: 0, bite: 0.0 }, pupil: 2, skin: 17, grain: 1.4, afloat: false, balance: 0.7, pace: 0.9,
    trunk: part({ length: 0.95, radius: 0.27, taper: 0.7, bulge: 0.5, flat: 1.1, limbs: [
      neck(1.2, 0.14, 0.7, -0.45, head(0.6, 0.16, 0.2, [eye(0.077, 0.09, 0.4, 0, 0.2)]), 0.3),
      limb({ from: 0.45, to: 0.45, out: -1.1, lean: -0.25, against: 3.14 }, leg(1.6, 0.17, -0.5)),
      limb({ from: 0.3, to: 0.3, out: 0.3, lean: 0.9 }, part({ length: 0.75, radius: 0.16, taper: 0.4, bulge: 0.4, flat: 0.3, lift: 0.2 })),
      limb({ from: 0.98, to: 0.98, around: 1, rows: 1, out: 1.571, lean: 0.8 }, part({ length: 0.8, radius: 0.2, taper: 0.8, bulge: 0.2, flat: 0.3, curl: -0.6 })),
    ] }),
  }),
  // a hunter on four legs
  prowler: whole({
    mouth: { wide: 0.6, round: 0, bite: 0.9 }, skin: 22, grain: 1.3, afloat: false, balance: 0.7, pace: 0.9,
    trunk: part({ length: 1.7, radius: 0.27, taper: 0.8, bulge: 0, flat: 1.15, limbs: [
      neck(0.55, 0.2, 0.85, -0.85, head(0.62, 0.21, 0.5, [
        eye(0.07, 0.09, 0.6, 0.2, 0.35),
        limb({ from: 0.05, to: 0.05, out: 0.95, lean: -0.3 }, part({ length: 0.27, radius: 0.09, taper: 0.2, bulge: 0.1, flat: 0.4, hard: true })),
      ])),
      ...legs(leg(1.05, 0.12, 0.4), leg(1.15, 0.16, -0.7)),
      tail(1.3, 0.07, 0.7, 1.1, 0.9),
    ] }),
  }),
  // a snake, its head held up
  slither: whole({
    mouth: { wide: 0.9, round: 0, bite: 0.7 }, skin: 16, grain: 1.8, afloat: false, balance: 0.5, pace: 0.8,
    trunk: part({ length: 3.2, radius: 0.13, taper: 0.2, bulge: 0.35, flat: 0.8, sway: 6, waves: 1.4, limbs: [
      neck(0.32, 0.115, 0.95, -1.15, head(0.42, 0.15, 0.55, [eye(0.06, 0.09, 0.6, 0, 0.35)])),
    ] }),
  }),

  // in the sea, or on the bottom of it
  glint: whole({
    mouth: { wide: 0.4, round: 0, bite: 0.2 }, pupil: 2, skin: 6, grain: 1.6, pace: 1.1, balance: 0.9,
    trunk: part({ length: 1.7, radius: 0.15, taper: 0.22, bulge: 0.95, flat: 1.9, sway: 1.2, waves: 0.7, limbs: [
      fin1(0.98, 1.4, 1.0, 0.75, 0.15), fin1(0.98, -1.4, 1.0, 0.75, 0.15),
      fin1(0.42, 1.5, 0.95, 0.6, 0.17), fin1(0.66, -1.5, 1, 0.4, 0.12),
      limb({ from: 0.28, to: 0.28, out: -0.15, lean: 0.95 }, part({ length: 0.55, radius: 0.11, taper: 0.45, bulge: 0.6, flat: 0.25, lift: 0.4 })),
      eye(0.09, 0.09, 0.35, 0, 0.12),
    ] }),
  }),
  lance: whole({
    mouth: { wide: 1, round: 0, bite: 1 }, pupil: 0, skin: 20, grain: 1.2, pace: 0.8, balance: 0.9,
    trunk: part({ length: 3.1, radius: 0.17, taper: 0.15, bulge: 1.05, flat: 1.05, sway: 1, waves: 0.7, limbs: [
      fin1(0.98, 1.45, 0.85, 1.05, 0.2), fin1(0.98, -1.45, 0.95, 0.6, 0.15),
      fin1(0.42, 1.5, 0.6, 0.75, 0.24), fin1(0.76, 1.5, 0.9, 0.3, 0.1),
      limb({ from: 0.32, to: 0.32, out: -0.3, lean: 0.75 }, part({ length: 1.05, radius: 0.22, taper: 0.2, bulge: 0.2, flat: 0.25, lift: 0.2 })),
      limb({ from: 0.68, to: 0.68, out: -0.5, lean: 0.95 }, part({ length: 0.45, radius: 0.11, taper: 0.3, bulge: 0.2, flat: 0.25 })),
      eye(0.07, 0.09, 0.3, 0, 0.13),
    ] }),
  }),
  // Plesiosaurus
  paddler: whole({
    mouth: { wide: 0.8, round: 0, bite: 0.9 }, pupil: 1, skin: 7, grain: 1.5, balance: 1, pace: 0.6,
    trunk: part({ length: 1.6, radius: 0.36, taper: 0.7, bulge: 0.5, flat: 0.75, limbs: [
      neck(1.9, 0.17, 0.6, -1.3, head(0.55, 0.15, 0.4, [eye(0.06, 0.09, 0.6, 0, 0.35)]), 0.1),
      limb({ from: 0.18, to: 0.18, out: -0.1, lean: 0.35 }, part({ length: 1.5, radius: 0.24, taper: 0.25, bulge: 0.3, flat: 0.25, lift: 1, waves: 0.2 })),
      limb({ from: 0.85, to: 0.85, out: -0.1, lean: 0.6, follow: 0 }, part({ length: 1.25, radius: 0.22, taper: 0.25, bulge: 0.3, flat: 0.25, lift: 1, turn: 2, waves: 0.2 })),
      tail(1, 0.2, 0.15, 1.4),
    ] }),
  }),
  jet: whole({
    mouth: { wide: 0.2, round: 1, bite: 0.5 }, pupil: 1, skin: 19, grain: 1.4, pace: 0.9, snap: 0.7, balance: 0.5, plan: 'tentacled',
    trunk: part({ length: 2.2, radius: 0.24, taper: 0.12, bulge: 0.55, flat: 1, squeeze: 0.16, limbs: [
      limb({ from: 0.02, to: 0.02, around: 8, lean: -1 }, part({ length: 1.3, radius: 0.07, taper: 0.3, bulge: 0.2, curl: 0.5, lift: 0.8, sway: 0.8 })),
      limb({ from: 0.82, to: 0.82, out: 0, lean: 0.35 }, part({ length: 0.75, radius: 0.32, taper: 0.15, bulge: 0.3, flat: 0.22, lift: 0.3, waves: 0.4 })),
      eye(0.11, 0.09, 0.1, 0, 0.12),
    ] }),
  }),
  octave: whole({
    mouth: { wide: 0.2, round: 1, bite: 0.3 }, pupil: 1, skin: 14, grain: 1.3, pace: 0.6, snap: 0.6, balance: 0.4, plan: 'tentacled',
    trunk: part({ length: 1.35, radius: 0.24, taper: 0.55, bulge: 1.05, flat: 1, squeeze: 0.16, limbs: [
      limb({ from: 0.02, to: 0.02, around: 8, lean: -0.95 }, part({ length: 1.9, radius: 0.12, taper: 0.15, bulge: 0.1, curl: 0.9, lift: 1, sway: 1 })),
      eye(0.1, 0.16, 0.9, 0, 0.27),
    ] }),
  }),
  lantern: whole({
    mouth: { wide: 0.3, round: 1, bite: 0.2 }, skin: 22, grain: 1.3, poise: 1.5, pace: 0.6, snap: 0.8,
    trunk: part({ length: 0.75, radius: 0.34, taper: 1.05, bulge: 0.35, flat: 1, squeeze: 0.2, limbs: [
      limb({ from: 0.85, to: 0.85, around: 6, lean: 0.9 }, part({ length: 0.75, radius: 0.27, taper: 0.7, bulge: 0.3, flat: 0.25, curl: 0.5, lift: 1, waves: 0.1 })),
      limb({ from: 0.98, to: 0.98, around: 3, lean: 1.4 }, part({ length: 1.7, radius: 0.08, taper: 0.4, bulge: 0.2, ribs: 7, ribbing: 0.25 })),
    ] }),
  }),
  nautilus: whole({
    mouth: { wide: 0.3, round: 1, bite: 0.5 }, pupil: 0, skin: 9, pace: 0.8, snap: 0.6, grain: 1.4, balance: 0.4, plan: 'tentacled',
    trunk: part({ length: 0.6, radius: 0.27, taper: 0.9, bulge: 0.15, flat: 1.1, squeeze: 0.16, limbs: [
      limb({ from: 0.75, to: 0.75, around: 1, out: 1.5, lean: 0.35 }, part({ length: 3.2, radius: 0.44, taper: 0.1, bulge: 0, curl: 12, flat: 0.8, ribs: 16, ribbing: 0.05, hard: true })),
      limb({ from: 0.02, to: 0.02, around: 8, lean: -0.9 }, part({ length: 0.95, radius: 0.07, taper: 0.3, bulge: 0.2, curl: 0.5, lift: 0.8, sway: 0.8 })),
      eye(0.12, 0.12, 0.1, 0, 0.35),
    ] }),
  }),
  // a feather star
  plume: whole({
    mouth: { wide: 0.3, round: 1, bite: 0 }, skin: 11, grain: 1.5, poise: 1.5, pace: 0.6, snap: 0.6, plan: 'star',
    trunk: part({ length: 0.3, radius: 0.2, taper: 0.8, bulge: 0.3, flat: 1, limbs: [
      limb({ from: 0.5, to: 0.5, around: 5, lean: -0.3 }, part({ length: 1.7, radius: 0.09, taper: 0.4, curl: -0.6, lift: 1.4, waves: 0.3, limbs: [
        limb({ from: 0.35, to: 0.95, rows: 2, lean: 0.5, shrink: 0.6 }, part({ length: 0.5, radius: 0.045, taper: 0.4 })),
      ] })),
    ] }),
  }),
  asterisk: whole({
    mouth: { wide: 0.3, round: 1, bite: 0 }, skin: 16, grain: 2, afloat: false, bed: true, balance: 1, poise: 1.5, pace: 0.5, plan: 'star',
    trunk: part({ length: 0.3, radius: 0.36, taper: 0.95, bulge: 0.1, flat: 1, limbs: [
      limb({ from: 0.5, to: 0.5, around: 5, lean: 0.05 }, part({ length: 1.25, radius: 0.24, taper: 0.3, bulge: 0, flat: 0.6, lift: 0.4, sway: 0.4, waves: 0.4 })),
    ] }),
  }),
  sidestep: whole({
    mouth: { wide: 0.4, round: 0, bite: 0.3 }, pupil: 2, skin: 5, grain: 1.4, afloat: false, bed: true, balance: 0.6, pace: 0.9,
    trunk: part({ length: 1.25, radius: 0.55, taper: 0.8, bulge: 0.3, flat: 0.45, limbs: [
      limb({ from: 0.22, to: 0.98, rows: 3, out: 0.2, lean: 0.1, shrink: 0.88, follow: 3.14, against: 3.14 }, part({ length: 1.35, radius: 0.06, taper: 0.4, bulge: 0.1, curl: -2, lift: 0.5, sway: 0.7 })),
      limb({ from: 0.05, to: 0.05, out: 0.1, lean: -0.7 }, part({ length: 0.95, radius: 0.1, taper: 0.8, bulge: 0.75, veer: 1.2, sway: 0.2 })),
      eye(0.08, 0.4, 1.1, -0.4),
    ] }),
  }),
  // wide wings
  veil: whole({
    mouth: { wide: 0.8, round: 0, bite: 0.1 }, skin: 12, pace: 0.6, grain: 1.5, balance: 0.9,
    trunk: part({ length: 1.7, radius: 0.36, taper: 0.12, bulge: 0.2, flat: 0.5, limbs: [
      limb({ from: 0.3, to: 0.3, out: 0.1, lean: 0.2 }, part({ length: 1.7, radius: 0.5, taper: 0.1, bulge: 0.2, flat: 0.22, veer: -0.7, lift: 1.3, waves: 0.4 })),
      limb({ from: 0, to: 0, out: 0.1, lean: -0.95 }, part({ length: 0.5, radius: 0.1, taper: 0.4, flat: 0.5, veer: -0.6 })),
      limb({ from: 1, to: 1, around: 1, lean: 1.45 }, part({ length: 1.6, radius: 0.045, taper: 0.3, sway: 0.8, waves: 0.7 })),
      eye(0.07, 0.15, 0.6, -0.3),
    ] }),
  }),
  // a bell of petals that closes and opens, trailing threads
  bell: whole({
    mouth: { wide: 0.3, round: 1, bite: 0.2 }, skin: 19, grain: 1.7, poise: 1.45, pace: 0.55, snap: 0.8,
    trunk: part({ length: 0.5, radius: 0.36, taper: 0.7, bulge: 0.2, flat: 1, limbs: [
      limb({ from: 0.2, to: 0.2, around: 8, lean: 0.35 }, part({ length: 1.1, radius: 0.3, taper: 0.5, bulge: 0.35, flat: 0.24, curl: 0.9, lift: 0.9, waves: 0.15 })),
      limb({ from: 0.95, to: 0.95, around: 5, lean: 1.2 }, part({ length: 1.7, radius: 0.075, taper: 0.5, bulge: 0, ribs: 8, ribbing: 0.25 })),
    ] }),
  }),
  // a flat worm of many rings, with nothing but its own waves to swim by
  ribbon: whole({
    mouth: { wide: 0.5, round: 0, bite: 0.8 }, skin: 15, grain: 2.4, pace: 0.8, balance: 0.6, plan: 'worm',
    trunk: part({ length: 3.6, radius: 0.19, taper: 0.45, bulge: 0.25, flat: 0.45, lift: 1.6, waves: 1, ribs: 14, ribbing: 0.1, limbs: [eye(0.06, 0.1, 0.9, -0.2, 0.1)] }),
  }),
};
