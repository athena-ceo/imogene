// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Stands in for the portraits of creatures where there is no graphics card: a plain square for each.
import type { portraits as real } from '../src/creatures/portraits';

const PLAIN = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='9' height='9'%3E%3Crect width='9' height='9' fill='teal'/%3E%3C/svg%3E";
export const portraits: typeof real = async (_where, sitters, taken) => sitters.forEach(({ key }) => taken(key, PLAIN));
