// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { chance, HALF, Land, type Obstacle, settle, SITES, type Spot } from '../src/world/land';
import * as grow from '../src/world/plants';

const FORMS = {
  flat: () => 0.5, none: () => 0, full: () => 1,
  waves: (x: number, y: number) => 0.5 + 0.5 * Math.sin(x * 9) * Math.cos(y * 7),
  steps: (x: number) => (Math.floor(x * 12) % 2 ? 1 : 0),
};

describe.each(Object.entries(FORMS))('an island whose hills are %s', (_, form) => {
  const land = new Land(form);

  it('rises from the sea on every side, whatever the image', () => {
    expect([...land.heights].every(Number.isFinite)).toBe(true);
    for (let a = 0; a < 360; a += 5) {
      const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
      expect(land.height(c * HALF * 0.98, s * HALF * 0.98)).toBeLessThan(-3);
    }
    expect(land.height(SITES.summit.x, SITES.summit.z)).toBeCloseTo(SITES.summit.h, 0);
  });

  it('lets a person land, and never lets them out to sea', () => {
    for (let a = 0; a < 360; a += 15) {
      let at: Spot = { x: SITES.landing.x, z: SITES.landing.z };
      for (let i = 0; i < 2500; i++) at = land.walk(at, Math.cos((a * Math.PI) / 180) * 0.1, Math.sin((a * Math.PI) / 180) * 0.1, []);
      expect(land.height(at.x, at.z)).toBeGreaterThan(-1.1);
      expect(Math.hypot(at.x - SITES.landing.x, at.z - SITES.landing.z)).toBeGreaterThan(2);
    }
  });

  it('has a way from the beach to the summit, the grove, the meadow and the cove', () => {
    const cell = 1;
    const key = (x: number, z: number): string => `${x},${z}`;
    const start: Spot = { x: SITES.landing.x, z: SITES.landing.z };
    const seen = new Set([key(start.x, start.z)]);
    for (const queue = [start]; queue.length; ) {
      const from = queue.pop()!;
      for (const [dx, dz] of [[cell, 0], [-cell, 0], [0, cell], [0, -cell]] as const) {
        const to = { x: from.x + dx, z: from.z + dz };
        if (seen.has(key(to.x, to.z))) continue;
        let at = from;
        for (let i = 0; i < 10; i++) if (land.open(at, { x: at.x + dx / 10, z: at.z + dz / 10 }, [])) at = { x: at.x + dx / 10, z: at.z + dz / 10 };
        if (Math.hypot(at.x - to.x, at.z - to.z) > 0.01) continue;
        seen.add(key(to.x, to.z));
        queue.push(to);
      }
    }
    for (const [name, s] of Object.entries(SITES)) expect(seen.has(key(s.x, s.z)), name).toBe(true);
  });
});

describe('walking', () => {
  const land = new Land(FORMS.flat);
  const [x, z] = [SITES.meadow.x, SITES.meadow.z];

  it('goes around what stands in the way, and out of it', () => {
    const trunk: Obstacle = { x: x + 2, z: z + 0.2, r: 0.8 };
    let at: Spot = { x, z };
    for (let i = 0; i < 60; i++) {
      at = land.walk(at, 0.1, 0, [trunk]);
      expect(Math.hypot(at.x - trunk.x, at.z - trunk.z)).toBeGreaterThanOrEqual(trunk.r - 1e-6);
    }
    expect(land.walk({ x: trunk.x + 0.1, z: trunk.z }, 0.1, 0, [trunk]).x).toBeGreaterThan(trunk.x + 0.1);
  });

  it('keeps the eyes above the water', () => {
    expect(land.eye({ x: HALF, z: HALF })).toBeGreaterThan(0.5);
  });
});

describe('what grows', () => {
  it('settles where it likes to be, with room, the same at every visit', () => {
    const land = new Land(FORMS.waves);
    const wish = { many: 30, low: 1, high: 9, steep: 0.6, apart: 2 };
    const spots = settle(land, wish, chance(7), []);
    expect(spots.length).toBeGreaterThan(10);
    expect(settle(land, wish, chance(7), [])).toEqual(spots);
    spots.forEach((s, i) => {
      expect(land.height(s.x, s.z)).toBeGreaterThanOrEqual(1);
      for (const o of spots.slice(i + 1)) expect(Math.hypot(s.x - o.x, s.z - o.z)).toBeGreaterThanOrEqual(4);
    });
  });

  const r = chance(3);
  const bodies: Record<string, THREE.BufferGeometry[]> = {
    parasol: grow.parasol(8, 3, r).map((b) => b.geometry), bloom: grow.bloom(2, 1, r).map((b) => b.geometry),
    shell: [grow.shell(1, 3.5, 12)], coral: [grow.coral(2, r)], cushion: [grow.cushion(1, FORMS.waves, 0.4)], gateway: [grow.gateway(7, 7)], blade: [grow.blade()],
  };
  it.each(Object.entries(bodies))('%s is a sound surface, with a place on its skin everywhere', (_, parts) => {
    for (const g of parts) {
      for (const name of ['position', 'normal', 'uv']) expect([...g.getAttribute(name).array].every(Number.isFinite), name).toBe(true);
      expect(g.getAttribute('uv').count).toBe(g.getAttribute('position').count);
      g.computeBoundingSphere();
      expect(g.boundingSphere!.radius).toBeLessThan(12);
    }
  });
});
