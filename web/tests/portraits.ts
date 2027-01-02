// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for the portraits of creatures and of the island where there is no graphics card: a plain square for each.
import type { LAND as key, likenesses as alike, portraits as real } from '../src/creatures/portraits';

const PLAIN = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9'%3E%3Crect width='9' height='9' fill='teal'/%3E%3C/svg%3E";
export const LAND: typeof key = 'land';
export const portraits: typeof real = async (_where, sitters, taken, _gone, land) => {
  sitters.forEach(({ key }) => taken(key, PLAIN));
  if (land) taken(LAND, PLAIN);
};
export const likenesses: typeof alike = async (_where, _soil, sitters, taken) => sitters.forEach(({ name }) => taken(name, PLAIN));
