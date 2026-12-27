// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { chance, HALF, type Obstacle, settle, type Spot } from '../src/world/land';
import { hazy } from '../src/world/looks';
import { nature } from '../src/world/nature';
import * as grow from '../src/world/plants';
import { homeland } from '../src/world/terrain';

const waves = (x: number, y: number): number => 0.5 + 0.5 * Math.sin(x * 9) * Math.cos(y * 7);
const land = homeland(nature(1, { shape: 'hills' }));

describe('the beach', () => {
  it('lets a person land, and never lets them out to sea', () => {
    const { landing } = land.plan.sites;
    for (let a = 0; a < 360; a += 15) {
      let at: Spot = { x: landing.x, z: landing.z };
      for (let i = 0; i < 2500; i++) at = land.walk(at, Math.cos((a * Math.PI) / 180) * 0.1, Math.sin((a * Math.PI) / 180) * 0.1, []);
      expect(land.height(at.x, at.z)).toBeGreaterThan(-1.1);
      expect(Math.hypot(at.x - landing.x, at.z - landing.z)).toBeGreaterThan(2);
    }
  });
});

describe('walking', () => {
  const { x, z } = land.plan.sites.meadow;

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
    shell: [grow.shell(1, 3.5, 12)], coral: [grow.coral(2, r)], cushion: [grow.cushion(1, waves, 0.4)], gateway: [grow.gateway(7, 7)], tusks: [grow.tusks(7, 6)], ring: [grow.ring(5)], knot: [grow.knot(8)], horn: [grow.horn(10)],
    ...Object.fromEntries((['globe', 'palm', 'candle', 'fern'] as const).map((kind) => [kind, grow[kind](8, 3, r).map((b) => b.geometry)])), blade: [grow.blade()],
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

it('two materials that differ are never drawn as one of them, once both are in the haze', () => {
  const plain = hazy(new THREE.MeshStandardMaterial());
  const own = new THREE.MeshStandardMaterial();
  own.onBeforeCompile = (s) => void (s.fragmentShader = '');
  expect(hazy(own).customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
  expect(hazy(new THREE.MeshStandardMaterial()).customProgramCacheKey()).toBe(plain.customProgramCacheKey());
});
