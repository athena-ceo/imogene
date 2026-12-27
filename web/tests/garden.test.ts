// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { type Place, read, write } from '../src/place';
import { plant } from '../src/plant';

const grown = (n: number) => Array.from({ length: n }, (_, k) => ({ id: `g${k}`, parent: k ? `g${k - 1}` : null, place: k, images: [] }));

describe.each([[190, 560], [190, 700], [340, 800]])('a plant in a plot of %i by %i', (width, height) => {
  test.each([1, 2, 5, 9, 25, 80])('stays inside it after %i generations', (n) => {
    const { spots } = plant(grown(n), 'some evolution', width, height);
    for (const s of spots) {
      expect(s.x - s.size / 2).toBeGreaterThanOrEqual(0);
      expect(s.x + s.size / 2).toBeLessThanOrEqual(width);
      expect(s.y - s.size / 2).toBeGreaterThanOrEqual(0);
      expect(s.y + s.size / 2).toBeLessThanOrEqual(height - 70);
    }
    expect(spots.filter((s) => s.last)).toHaveLength(1);
    expect(spots.every((s, k) => !k || s.y < spots[k - 1]!.y)).toBe(true);
  });
});

test('a branch leaves from the generation it was bred from', () => {
  const stem = grown(3);
  stem[2]!.parent = 'g0';
  const { spots, paths } = plant(stem, 'fork', 300, 700);
  expect(paths[2]).toMatch(new RegExp(`^M${spots[0]!.x} ${spots[0]!.y}C`));
});

test.each<Place>([
  { screen: 'home' },
  { screen: 'start' },
  { screen: 'garden', kept: false },
  { screen: 'garden', kept: true },
  { screen: 'pool', evolution: 'e', generation: 'g', image: null, aside: true },
  { screen: 'pool', evolution: 'e', generation: 'g', image: 'i', large: true },
  { screen: 'pool', evolution: 'e', generation: null, image: 'i' },
  { screen: 'keep', image: 'i' },
])('the address of %o leads back to it', (place) => {
  const url = new URL(write(place), 'http://x');
  expect(read(url.pathname, url.search)).toEqual(place);
});
