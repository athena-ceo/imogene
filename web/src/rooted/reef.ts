// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The garden of the seabed: a reef in the middle, which the swimmers go round, and taller things in a wide ring about them.
import { Hands } from '../creatures/hands';
import BodyWorker from './body.worker?worker';
import type { Kind } from './first';
import type { Soil } from './garden';
import type { Rooted } from './genome';
import { bodyOf } from './grow';
import { Stand, wet } from './stand';
import type { Flesh } from './tissue';

const PLAN: [Kind, x: number, z: number, turn: number, size: number][] = [
  ['staghorn', 0.9, -1.2, 0, 1.05], ['brain', -1.9, 0.9, 0, 0.85], ['starry', 1.9, 1.3, 1, 0.9], ['table', -1.7, -2.1, 0.5, 0.85], ['anemone', 0.1, 2.2, 0, 1], ['anemone', -0.9, 3, 2, 0.6], ['plume', 3.2, -0.3, 0, 0.85],
  ['plume', 3.5, 0.5, 2, 0.6], ['pinwheel', -3.5, -0.3, 0, 0.75], ['lacework', 0, 0.3, 0, 0.7],
  ['kelp', -6.5, -9.5, 0, 1], ['kelp', -3.4, -11.6, 2, 0.9], ['kelp', 9.6, -8, 4, 0.9], ['fan', 5.4, -9, 0.35, 1.1], ['fan', -10.6, -3, 1.2, 0.9], ['pipes', 10.6, 1.4, 0, 1], ['glass', 1, -10, 0, 1.1],
  ['grapes', 7.6, 7.8, 0, 0.9], ['lacework', 4.2, 10.6, 2, 0.8], ['staghorn', -8.6, 7.4, 2, 0.8], ['grass', -10.4, 3.8, 0, 1.1], ['grass', -11.8, 1.2, 1, 1.1], ['grass', 11.8, -2.6, 2, 1.1], ['grass', 10, 5.2, 3, 0.9], ['grapes', -5.8, 9.6, 2, 0.7],
];
let hands: Hands<Rooted, Flesh> | undefined;

export const reef: Soil<Rooted> = {
  plan: PLAN, size: 1.8, tallest: 3.4, // water would hide taller ones
  swell: [0.3, 1],
  grown: (k, first) => (hands ??= new Hands(() => new BodyWorker(), bodyOf, 2)).ask(k, first),
  stand: (k, body, late) => new Stand(k, body, wet(k), late, k.habit === 'crown'),
  hard: ({ habit, genes }, { max }) => (habit === 'mound' || habit === 'vase' || habit === 'glass' || (habit === 'branch' && genes.soft < 0.5) ? 0.8 * Math.max(max.x, max.z) : 0),
};
