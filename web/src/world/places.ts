// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What an image can become on the island, which images suit each place, and what a whole garden becomes there.
import { type Tree, isCall } from '../drawing/plan';

/** How fine the detail of an image is, as the checks measure it, and whether it is a living tissue. */
export type Nature = { detail: number; grown: boolean };

export const PLACES = {
  sky: { detail: 0.02, grown: false },
  sea: { detail: 0.07, grown: true },
  moss: { detail: 0.1, grown: false }, // the hills
  sand: { detail: 0.08, grown: false },
  cliff: { detail: 0.05, grown: false },
  shell: { detail: 0.13, grown: false }, // the great one on the summit
  canopy: { detail: 0.07, grown: true }, // canopies that go on growing
  cap: { detail: 0.07, grown: true }, // the other canopies
  underside: { detail: 0.08, grown: true }, // under them, and the grass
  stem: { detail: 0.2, grown: true },
  coral: { detail: 0.09, grown: true },
  branch: { detail: 0.11, grown: true }, // rarer corals
  whelk: { detail: 0.05, grown: true }, // folded cushions
  cushion: { detail: 0.08, grown: true },
  petal: { detail: 0.15, grown: false },
  head: { detail: 0.14, grown: true }, // the heart of a flower
  blade: { detail: 0.12, grown: true }, // its stem
} satisfies Record<string, Nature>;
export type Role = keyof typeof PLACES;
export const ROLES = Object.keys(PLACES) as Role[];

const TISSUE = new Set(['diffusion', 'growth', 'reef', 'stripes', 'cells', 'veins', 'seeds']);
/** Whether tissue shows in the form of an image. */
export function isGrown(tree: Tree): boolean {
  const form = (tree as Tree[]).find((part) => isCall(part) && part[0] === 'form') ?? tree;
  const holds = (t: Tree): boolean => isCall(t) && (TISSUE.has(t[0]) || t.slice(1).some((a) => holds(a as Tree)));
  return holds(form);
}

const WRONG_KIND = 0.06; // as bad as this much more detail
const misfit = (image: Nature, role: Role): number => Math.abs(image.detail - PLACES[role].detail) + (image.grown === PLACES[role].grown ? 0 : WRONG_KIND);
const by = <T>(all: readonly T[], cost: (t: T) => number): T[] => [...all].sort((a, b) => cost(a) - cost(b));

/** The images of a garden for a place, those that suit it best first. */
export const imagesFor = <T extends Nature>(role: Role, images: readonly T[]): T[] => by(images, (i) => misfit(i, role));
/** The places for an image, those it suits best first. */
export const placesFor = (image: Nature): Role[] => by(ROLES, (r) => misfit(image, r));

const MOST = 4; // places for one image: a garden of a few does not make an island of one pattern
const SUITS = 0.09; // an image takes more than one place only where it fits as well as this

/** What a garden becomes, given its images from the oldest: the places that nothing in it suits are left out. Each image is
 * given its places in turn, so that one more changes a few of them and leaves the rest of the island as it was known. */
export function propose<T extends Nature>(images: readonly T[]): Partial<Record<Role, T>> {
  const worn = new Map<Role, T>();
  const holds = (image: T): number => [...worn.values()].filter((i) => i === image).length;
  images.forEach((image, n) => {
    const share = Math.min(MOST, Math.max(1, Math.floor(ROLES.length / (n + 1))));
    const better = (role: Role, holder: T): boolean => misfit(image, role) < misfit(holder, role);
    for (const role of placesFor(image)) {
      const mine = holds(image);
      if (mine === share || (mine && misfit(image, role) > SUITS)) break;
      const holder = worn.get(role);
      const others = holder ? holds(holder) : 0;
      // while there is room, nobody's only place is taken, and everyone has one
      const yields = others > 1 ? !mine || others > share || better(role, holder!) : n >= ROLES.length && better(role, holder!);
      if (!holder || yields) worn.set(role, image);
    }
  });
  return Object.fromEntries(worn);
}
