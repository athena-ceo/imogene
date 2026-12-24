// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, it } from 'vitest';
import type { Tree } from '../src/drawing/plan';
import { type Nature, type Role, imagesFor, isGrown, PLACES, placesFor, propose, ROLES } from '../src/world/places';
import { coloured, raised } from '../src/world/skins';
import { WILD } from '../src/world/wild';
import { plan } from '../src/drawing/plan';
import { chance } from '../src/world/land';

const image = (form: Tree): Tree => ['image', ['form', form], ['light', 0.8], ['colour', ['cells', 3, 1]]];

describe('what an image can become', () => {
  it('knows tissue by the form, not by the colours, however deep', () => {
    expect(isGrown(image(['noise', 1, 2]))).toBe(false);
    for (const gene of ['diffusion', 'reef', 'stripes', 'cells', 'veins', 'seeds']) expect(isGrown(image(['at', ['tone', [gene, 1, 2]], ['here']])), gene).toBe(true);
    expect(isGrown(['free', ['cells', 3, 1]])).toBe(true);
  });

  it('offers every place and every image once, whatever the image', () => {
    for (const grown of [true, false])
      for (const detail of [0, 0.07, 1]) expect([...placesFor({ grown, detail })].sort()).toEqual([...ROLES].sort());
    const some = [0, 0.1, 0.3].flatMap((detail) => [{ detail, grown: true }, { detail, grown: false }]);
    for (const role of ROLES) expect(new Set(imagesFor(role, some)).size).toBe(some.length);
  });

  it('puts first an image made for the place', () => {
    for (const role of ROLES) {
      const { detail, grown } = PLACES[role];
      const [made, other] = [{ detail, grown }, { detail, grown: !grown }];
      expect(imagesFor(role, [other, { detail: detail + 0.2, grown }, made])[0]).toBe(made);
      expect(placesFor(made).map((r) => PLACES[r]).findIndex((p) => p.detail === detail && p.grown === grown)).toBe(0);
    }
  });

  it('has something wild for every place', () => {
    expect(Object.keys(WILD).sort()).toEqual([...ROLES].sort());
  });

  it('makes a surface of any image, with parts or free', () => {
    const free: Tree = ['free', ['look', ['photo']]];
    for (const tree of [free, ...ROLES.map((r) => WILD[r].tree)]) for (const as of [coloured, raised]) expect(() => plan(as(tree))).not.toThrow();
  });
});

type Known = Nature & { id: number };
/** Gardens that nobody arranged: of each kind, and of each size. */
const KINDS: Record<string, (random: () => number) => number> = { mixed: (r) => r() * 0.25, dull: (r) => r() * 0.015, busy: (r) => 0.3 + r() * 0.2, alike: () => 0.08 };
const garden = (kind: string, many: number): Known[] => {
  const random = chance(many + kind.length);
  return Array.from({ length: many }, (_, id) => ({ id, detail: KINDS[kind]!(random), grown: random() < 0.5 }));
};
const homes = (worn: Partial<Record<Role, Known>>, id: number): number => Object.values(worn).filter((i) => i.id === id).length;

describe.each(Object.keys(KINDS))('an island from a garden that is %s', (kind) => {
  it.each([0, 1, 2, 5, 16, 17, 40, 200])('of %s images', (many) => {
    const images = garden(kind, many);
    const worn = propose(images);
    expect(propose(images)).toEqual(worn); // the same at every visit
    // everyone finds their images again while there is room, and no image takes over
    if (many <= ROLES.length) for (const { id } of images) expect(homes(worn, id)).toBeGreaterThan(0);
    for (const { id } of images) expect(homes(worn, id)).toBeLessThanOrEqual(4);
  });

  it('changes little when one more image is kept', () => {
    for (let many = 1; many < 40; many++) {
      const images = garden(kind, many);
      const [before, after] = [propose(images.slice(0, -1)), propose(images)];
      const changed = ROLES.filter((r) => before[r] !== after[r]);
      expect(changed.length).toBeLessThanOrEqual(4);
      for (const r of changed) expect(after[r]).toBe(images.at(-1));
    }
  });
});
