// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The bodies the menagerie begins with. They were drawn by hand, as one curates the ancestors of a garden; how each
// one moves was not: it was found by evolution, in tools/creatures.
import { type Creature, make } from './genes';

const { part, limb, settle } = make;
const whole = (some: Partial<Creature> & Pick<Creature, 'trunk'>): Creature => settle({ poise: 0, pace: 0.7, snap: 0.3, afloat: true, skin: 0, grain: 1, ...some });
const eye = (radius: number, long = 0.15, out = 0.7, lean = -0.5, from = 0.05) => limb({ from, to: from, out, lean }, part({ length: long, radius, taper: 0.95, bulge: 0, eye: true }));

/** The animals of the past that some of them remember, and where to read about each. */
export const AFTER: Record<string, { name: string; link: string }> = {
  Reverie: { name: 'Hallucigenia', link: 'https://burgess-shale.rom.on.ca/fossils/hallucigenia-sparsa/' },
  Quintet: { name: 'Opabinia', link: 'https://burgess-shale.rom.on.ca/fossils/opabinia-regalis/' },
  Halberd: { name: 'Wiwaxia', link: 'https://burgess-shale.rom.on.ca/fossils/wiwaxia-corrugata/' },
  Hundred: { name: 'Arthropleura', link: 'https://www.nhm.ac.uk/discover/news/2024/october/largest-ever-millipede-head-revealed.html' },
  Sail: { name: 'Dimetrodon', link: 'https://en.wikipedia.org/wiki/Dimetrodon' },
  Wader: { name: 'Tiktaalik', link: 'https://en.wikipedia.org/wiki/Tiktaalik' },
};

export const PLANS: Record<string, Creature> = {
  // a long swimmer with a row of fins on each side
  ribbon: whole({
    skin: 15, grain: 2.4, pace: 0.8,
    trunk: part({ length: 3.2, radius: 0.2, taper: 0.18, bulge: 0.5, flat: 1.15, sway: 1.6, waves: 1, ribs: 12, ribbing: 0.05, limbs: [
      limb({ from: 0.2, to: 0.85, rows: 6, out: 0.15, lean: 0.75, shrink: 0.55, follow: 0.9 }, part({ length: 0.75, radius: 0.13, taper: 0.25, bulge: 0.5, flat: 0.25, lift: 0.7, waves: 0.3 })),
      limb({ from: 0.98, to: 0.98, out: 1.2, lean: 1.1 }, part({ length: 0.7, radius: 0.12, taper: 0.2, bulge: 0.7, flat: 0.3 })),
      eye(0.075),
    ] }),
  }),
  // a bell of petals that closes and opens, trailing threads
  bell: whole({
    skin: 19, grain: 1.7, poise: 1.45, pace: 0.55, snap: 0.8,
    trunk: part({ length: 0.5, radius: 0.36, taper: 0.7, bulge: 0.2, flat: 1, limbs: [
      limb({ from: 0.2, to: 0.2, around: 8, lean: 0.35 }, part({ length: 1.1, radius: 0.3, taper: 0.5, bulge: 0.35, flat: 0.24, curl: 0.9, lift: 0.9, waves: 0.15 })),
      limb({ from: 0.95, to: 0.95, around: 5, lean: 1.2 }, part({ length: 2.2, radius: 0.06, taper: 0.5, bulge: 0, ribs: 8, ribbing: 0.25, lift: 0.7, waves: 1 })),
    ] }),
  }),
  // a wound shell, and the arms that carry it along
  nautilus: whole({
    skin: 13, pace: 0.8, snap: 0.6, grain: 1.2,
    trunk: part({ length: 3.2, radius: 0.46, taper: 0.09, bulge: 0, flat: 0.9, curl: 10.5, ribs: 14, ribbing: 0.09, hard: true, limbs: [
      limb({ from: 0.02, to: 0.02, around: 8, lean: -0.85 }, part({ length: 1.15, radius: 0.1, taper: 0.25, bulge: 0.2, curl: 0.7, lift: 1.2, waves: 0.5 })),
      eye(0.12, 0.15, 0.5, -0.2, 0.08),
    ] }),
  }),
  // wide wings
  veil: whole({
    skin: 12, pace: 0.6, grain: 1.5,
    trunk: part({ length: 1.7, radius: 0.36, taper: 0.12, bulge: 0.2, flat: 0.5, limbs: [
      limb({ from: 0.3, to: 0.3, out: 0.1, lean: 0.2 }, part({ length: 1.7, radius: 0.5, taper: 0.1, bulge: 0.2, flat: 0.22, veer: -0.7, lift: 1.3, waves: 0.4 })),
      limb({ from: 0, to: 0, out: 0.1, lean: -0.95 }, part({ length: 0.5, radius: 0.1, taper: 0.4, flat: 0.5, veer: -0.6 })),
      limb({ from: 1, to: 1, around: 1, lean: 1.45 }, part({ length: 1.6, radius: 0.045, taper: 0.3, sway: 0.8, waves: 0.7 })),
      eye(0.07, 0.15, 0.6, -0.3),
    ] }),
  }),
  // ---- on land. Their bodies remember the Cambrian seas and the first forests, as the design document tells.
  // Hallucigenia: soft legs below, spines above
  reverie: whole({
    skin: 15, grain: 2, afloat: false, pace: 0.8,
    trunk: part({ length: 2.9, radius: 0.2, taper: 0.5, bulge: 0.25, flat: 1.05, ribs: 12, ribbing: 0.08, limbs: [
      limb({ from: 0.18, to: 0.9, rows: 6, out: -0.55, shrink: 0.9, follow: 1, against: 3.14 }, part({ length: 1, radius: 0.095, taper: 0.5, bulge: 0.1, curl: -0.7, lift: 0.4, sway: 0.7 })),
      limb({ from: 0.18, to: 0.9, rows: 6, out: 1.15, lean: 0.15, shrink: 0.8 }, part({ length: 1.05, radius: 0.085, taper: 0.1, bulge: 0, curl: 0.35, hard: true })),
      eye(0.07),
    ] }),
  }),
  // Opabinia: five eyes, and a trunk to feel with
  quintet: whole({
    skin: 12, grain: 1.7, afloat: false, pace: 0.8,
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
    skin: 13, grain: 1.5, afloat: false, pace: 0.7,
    trunk: part({ length: 2.3, radius: 0.46, taper: 0.5, bulge: 0.4, flat: 0.45, reach: 0.1, waves: 1.1, limbs: [
      limb({ from: 0.2, to: 0.85, rows: 5, out: 1.1, lean: 0.5, shrink: 0.75 }, part({ length: 0.95, radius: 0.1, taper: 0.12, bulge: 0.3, flat: 0.4, curl: 0.4, hard: true })),
      limb({ from: 0.12, to: 0.92, rows: 5, out: -0.25, shrink: 0.8, follow: 1.2, against: 3.14 }, part({ length: 0.62, radius: 0.13, taper: 0.6, bulge: 0.2, curl: -0.8, lift: 0.4, sway: 0.7 })),
      eye(0.07, 0.4, 0.6, -0.8),
    ] }),
  }),
  // Arthropleura, of the coal forests: broad plates and many legs
  hundred: whole({
    skin: 6, grain: 2.6, afloat: false, pace: 0.8,
    trunk: part({ length: 3.2, radius: 0.34, taper: 0.5, bulge: 0.35, flat: 0.5, ribs: 11, ribbing: 0.16, limbs: [
      limb({ from: 0.1, to: 0.95, rows: 7, out: 0.1, shrink: 0.75, follow: 1, against: 3.14 }, part({ length: 1, radius: 0.09, taper: 0.45, curl: -1.9, lift: 0.6, sway: 0.8 })),
      limb({ from: 0, to: 0, out: 0.5, lean: -0.8 }, part({ length: 0.95, radius: 0.045, taper: 0.4, curl: 1, sway: 0.4, waves: 0.4 })),
      eye(0.09, 0.15, 0.9, -0.4),
    ] }),
  }),
  // a round body on tall legs, eyes held high
  strider: whole({
    skin: 10, grain: 1.8, afloat: false, pace: 0.8,
    trunk: part({ length: 0.95, radius: 0.36, taper: 0.7, bulge: 0.35, flat: 0.8, limbs: [
      limb({ from: 0.15, to: 0.9, rows: 3, out: 0.45, shrink: 0.95, follow: 3.14, against: 3.14 }, part({ length: 1.6, radius: 0.1, taper: 0.35, bulge: 0.1, curl: -2.3, lift: 0.5, sway: 0.7 })),
      limb({ from: 0.02, to: 0.02, out: -0.1, lean: -0.8 }, part({ length: 0.8, radius: 0.12, taper: 0.7, bulge: 0.7, veer: 1.1, curl: 0.4, sway: 0.3 })),
      eye(0.085, 0.65, 0.9, -0.5),
    ] }),
  }),
  // a shell carried on a soft foot
  carrier: whole({
    skin: 1, afloat: false, pace: 0.6, grain: 1.7,
    trunk: part({ length: 2.1, radius: 0.27, taper: 0.25, bulge: 0.35, flat: 0.62, reach: 0.25, waves: -1.2, limbs: [
      limb({ from: 0.45, to: 0.45, around: 1, out: 1.571, lean: 0.1 }, part({ length: 2.7, radius: 0.42, taper: 0.1, bulge: 0, curl: 11, ribs: 13, ribbing: 0.1, hard: true })),
      limb({ from: 0.1, to: 0.1, out: -0.2, lean: -0.8 }, part({ length: 0.5, radius: 0.06, taper: 0.5 })),
      eye(0.07, 0.55, 1, -0.5),
    ] }),
  }),
  // Dimetrodon, long before the dinosaurs: a sail held up by spines
  sail: whole({
    skin: 14, grain: 1.6, afloat: false, pace: 0.8,
    trunk: part({ length: 3.1, radius: 0.27, taper: 0.12, bulge: 0.55, flat: 1, sway: 0.4, waves: 0.6, limbs: [
      limb({ from: 0.2, to: 0.62, rows: 6, around: 1, out: 1.571, lean: 0.12, shrink: 0.75 }, part({ length: 1.25, radius: 0.1, taper: 0.35, bulge: 0.35, flat: 1.8, hard: true })),
      limb({ from: 0.2, to: 0.6, rows: 2, out: -0.1, follow: 3.14, against: 3.14 }, part({ length: 0.95, radius: 0.13, taper: 0.6, bulge: 0.1, curl: -1.5, lift: 0.5, sway: 0.8 })),
      eye(0.07, 0.15, 0.8, -0.3),
    ] }),
  }),
  // Tiktaalik, a fish with shoulders, on its way out of the water
  wader: whole({
    skin: 7, grain: 2, afloat: false, pace: 0.7,
    trunk: part({ length: 3, radius: 0.33, taper: 0.1, bulge: 0.3, flat: 0.62, sway: 0.8, waves: 0.7, limbs: [
      limb({ from: 0.22, to: 0.22, out: -0.05, against: 3.14 }, part({ length: 1, radius: 0.17, taper: 0.9, bulge: 0.1, flat: 0.45, curl: -1.1, veer: 0.4, lift: 0.8, sway: 1 })),
      limb({ from: 0.6, to: 0.6, out: -0.05, follow: 1.5, against: 3.14 }, part({ length: 0.7, radius: 0.12, taper: 0.8, flat: 0.45, curl: -1, veer: 0.4, lift: 0.6, sway: 0.8 })),
      eye(0.08, 0.15, 1.1, -0.2, 0.07),
    ] }),
  }),
  // a small one, that lives in company
  pip: whole({
    skin: 20, grain: 0.8, afloat: false, pace: 1.1,
    trunk: part({ length: 1, radius: 0.17, taper: 0.55, bulge: 0.5, flat: 0.85, limbs: [
      limb({ from: 0.15, to: 0.85, rows: 3, out: 0, follow: 3.14, against: 3.14 }, part({ length: 0.62, radius: 0.065, taper: 0.5, curl: -1.6, lift: 0.5, sway: 0.7 })),
      limb({ from: 1, to: 1, around: 1, out: 1.2, lean: 1 }, part({ length: 0.5, radius: 0.07, taper: 0.3, curl: 1.4, sway: 0.4 })),
      eye(0.065, 0.32, 1, -0.4),
    ] }),
  }),
};
