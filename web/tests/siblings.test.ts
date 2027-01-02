// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Plant } from '../src/flora/genome';
import { remember, siblingOf } from '../src/rooted/siblings';

const genes = (n: number) => ({ n }) as unknown as Plant;
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
});
afterEach(() => void vi.unstubAllGlobals());

test('a young plant is found again by its name, as it was last', () => {
  remember('12', genes(1));
  remember('13', genes(2));
  remember('12', genes(3));
  expect(siblingOf('12')).toEqual(genes(3));
  expect(siblingOf('13')).toEqual(genes(2));
  expect(siblingOf('14')).toBeUndefined();
});

test('only the last ones are remembered', () => {
  for (let i = 0; i < 60; i++) remember(`${i}`, genes(i));
  expect(siblingOf('0')).toBeUndefined();
  expect(siblingOf('59')).toEqual(genes(59));
});

test('a browser that keeps nothing forgets them, without a fault', () => {
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => { throw new Error('full'); } });
  remember('12', genes(1));
  expect(siblingOf('12')).toBeUndefined();
});
