// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The first of each line that stays in one place under the sea.
import type { Genome as Silica } from '../silica/genome';
import type { Rooted } from './genome';

const SPONGE: Silica = {
  seed: 4, form: ['twist', 0.5, ['tower', 3, 0.42, 0.22]], colours: [], tiles: 620, relax: 12, grade: 0.15, feed: 0.04, spots: 0.5, grain: 0.6, guide: 0.6, swirl: 0.5, climb: 0.3, wander: 0.1, scent: 0.1, nerve: -1,
  silica: 5, food: 4, spines: 0.16, reach: 2, length: 0.3, stout: 1.2, curl: 0.2, blades: 0, hole: 0.8, uneven: 0.1, round: 0.5, thick: 0.17, relief: 0.1,
};
export const ROOTED = {
  kelp: { habit: 'frond', seed: 3, dots: 0, colours: [[0.08, 0.6, 0.26], [0.1, 0.75, 0.4], [0.13, 0.85, 0.56]], genes: { stems: 4, spread: 0.3, tall: 4.2, lean: 0.12, thin: 0.022, broad: 0, leaves: 15, first: 0.12, turn: 2.4, long: 1.35, wide: 0.13, ruffle: 0.3, float: 0.038, droop: -0.55, soft: 0.85 } },
  grass: { habit: 'frond', seed: 5, dots: 0, colours: [[0.34, 0.55, 0.26], [0.29, 0.65, 0.42], [0.2, 0.75, 0.62]], genes: { stems: 90, spread: 0.95, tall: 1.05, lean: 0.25, thin: 0.006, broad: 0.02, leaves: 0, first: 0.2, turn: 2.4, long: 0, wide: 0.02, ruffle: 0.15, float: 0, droop: 0, soft: 1 } },
  grapes: { habit: 'frond', seed: 8, dots: 0, colours: [[0.33, 0.5, 0.24], [0.3, 0.6, 0.42], [0.25, 0.7, 0.62]], genes: { stems: 22, spread: 0.55, tall: 0.62, lean: 0.25, thin: 0.014, broad: 0, leaves: 30, first: 0.12, turn: 2.4, long: 0, wide: 0.02, ruffle: 0, float: 0.034, droop: 0, soft: 0.5 } },
  lacework: { habit: 'branch', seed: 11, dots: 0, colours: [[0.94, 0.7, 0.28], [0.96, 0.75, 0.46], [0.99, 0.85, 0.7]], genes: { tall: 1.3, wide: 0.65, flat: 0.75, low: 0.12, round: 0.75, many: 1500, apart: 0.033, rise: 0.35, wander: 0.2, thin: 0.008, pipe: 1.95, knob: 0, soft: 0.8 } },
  staghorn: { habit: 'branch', seed: 21, dots: 0.3, colours: [[0.06, 0.5, 0.42], [0.05, 0.8, 0.62], [0.14, 0.9, 0.88]], genes: { tall: 1.3, wide: 1.05, flat: 1, low: 0.2, round: 0.35, many: 420, apart: 0.082, rise: 0.45, wander: 0.15, thin: 0.028, pipe: 3.1, knob: 0.15, soft: 0 } },
  table: { habit: 'branch', seed: 31, dots: 0.4, colours: [[0.64, 0.4, 0.38], [0.6, 0.55, 0.6], [0.5, 0.7, 0.86]], genes: { tall: 0.85, wide: 1.5, flat: 1, low: 0.84, round: 0.05, many: 900, apart: 0.046, rise: 0.12, wander: 0.05, thin: 0.02, pipe: 2.5, knob: 0.25, soft: 0 } },
  fan: { habit: 'branch', seed: 41, dots: 0.25, colours: [[0.78, 0.6, 0.32], [0.82, 0.65, 0.52], [0.1, 0.9, 0.7]], genes: { tall: 1.9, wide: 1.15, flat: 0.06, low: 0.1, round: 0.6, many: 2100, apart: 0.026, rise: 0.1, wander: 0.22, thin: 0.008, pipe: 2.0, knob: 0.1, soft: 0.3 } },
  brain: { habit: 'mound', seed: 51, dots: 0, colours: [[0.25, 0.45, 0.32], [0.17, 0.65, 0.5], [0.13, 0.75, 0.66]], genes: { tall: 0.68, wide: 0.9, lumps: 0.1, feed: 0.036, spots: 0, grain: 0.8, relief: 0.085 } },
  starry: { habit: 'mound', seed: 62, dots: 0, colours: [[0.5, 0.5, 0.3], [0.47, 0.6, 0.42], [0.47, 0.6, 0.6]], genes: { tall: 0.75, wide: 0.62, lumps: 0.3, feed: 0.035, spots: 1, grain: 0.5, relief: 0.09 } },
  anemone: { habit: 'crown', seed: 71, dots: 0, colours: [[0.02, 0.75, 0.45], [0.08, 0.7, 0.62], [0.9, 0.85, 0.7]], genes: { tall: 0.34, wide: 0.34, arms: 130, rows: 0.72, long: 0.6, thin: 0.027, swell: 0.85, curl: 0.45, cup: 0.25, feather: 0, barb: 0.05, soft: 0.9 } },
  pinwheel: { habit: 'crown', seed: 81, dots: 0, colours: [[0.72, 0.45, 0.32], [0.77, 0.6, 0.52], [0.45, 0.8, 0.72]], genes: { tall: 0.9, wide: 0.13, arms: 96, rows: 0.55, long: 0.72, thin: 0.012, swell: 0, curl: 0.7, cup: 0.5, feather: 0, barb: 0.05, soft: 1 } },
  plume: { habit: 'crown', seed: 91, dots: 0, colours: [[0.09, 0.4, 0.45], [0.02, 0.85, 0.5], [0.1, 0.7, 0.9]], genes: { tall: 1.05, wide: 0.07, arms: 34, rows: 0.1, long: 0.6, thin: 0.01, swell: 0, curl: 0.15, cup: 0.72, feather: 22, barb: 0.07, soft: 0.5 } },
  pipes: { habit: 'vase', seed: 101, dots: 0.35, colours: [[0.06, 0.7, 0.24], [0.11, 0.9, 0.52], [0.14, 0.95, 0.66]], genes: { tubes: 8, tall: 1.35, wide: 0.17, flare: 0.25, spread: 0.55, lean: 0.25, feed: 0.04, spots: 0.1, grain: 0.7, relief: 0.03 } },
  glass: { habit: 'glass', seed: 111, dots: 0, colours: [[0.52, 0.25, 0.6], [0.5, 0.3, 0.82], [0.1, 0.45, 0.88]], genes: { tall: 1.5 }, silica: SPONGE },
} as const satisfies Record<string, Rooted>;
export type Kind = keyof typeof ROOTED;
export const KINDS = Object.keys(ROOTED) as Kind[];
