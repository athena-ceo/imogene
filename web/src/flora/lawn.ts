// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The garden of the meadow: low flowers in the middle, where the animals walk, and trees in a wide ring about them.
import { Hands } from '../creatures/hands';
import type { Soil } from '../rooted/garden';
import { Stand } from '../rooted/stand';
import type { Flesh } from '../rooted/tissue';
import { bodyOf } from './body';
import BodyWorker from './body.worker?worker';
import { dry } from './dress';
import type { Kind } from './first';
import type { Plant } from './genome';

const PLAN: [Kind, x: number, z: number, turn: number, size: number][] = [
  ['sunwheel', -1.5, -0.6, 0.2, 1], ['lily', 1.3, -0.9, 0, 1], ['bells', -0.2, 1.5, 0.5, 0.9], ['lace', 2.5, 1, 0, 1], ['barrel', -2.6, 1.9, 0, 0.9], ['blade', 0.9, 2.9, 0.3, 0.8], ['tussock', -3.6, -0.4, 0, 0.8], ['fern', 0, -3, 0.7, 0.9],
  ['shade', -6.6, -4.4, 0, 1.1], ['spire', 4.4, -7, 1, 1.1], ['parasol', 7.6, -1.6, 0, 0.9], ['weeper', -7.4, 2.8, 2, 1.1], ['bottle', -0.4, -7.2, 0.6, 1.15], ['palm', 6.4, 4.6, 2.2, 1.1], ['candle', -3.6, -7.4, 0.4, 1], ['reed', -4.4, 6.6, 0, 0.95],
  ['palm', 7.9, 5.6, 4, 0.9], ['sunwheel', 3.6, 6.4, 1.4, 0.9], ['sunwheel', 4.4, 7.3, 2.4, 0.75], ['bells', 0.8, 7.4, 2, 0.9], ['lace', -1.9, 6.2, 2, 0.9], ['tussock', 4.9, 1.2, 2, 0.9], ['tussock', 2, -5.2, 1, 1], ['barrel', 5.6, 2.6, 1, 0.9], ['blade', -5.8, -0.6, 1, 0.9], ['fern', -5.6, 4.2, 2, 0.9],
];
let hands: Hands<Plant, Flesh> | undefined;

export const lawn: Soil<Plant> = {
  plan: PLAN, size: 1.2, tallest: 6,
  swell: [0.06, 0.3], // here it is the wind
  grown: (k, first) => (hands ??= new Hands(() => new BodyWorker(), bodyOf, 2)).ask(k, first),
  stand: (k, body, late) => new Stand(k, body, dry(k), late),
  // round its trunks, or the whole of it if it has thorns
  hard: ({ genes: { frame, stem, guard } }) => (stem.stout > 0.05 || guard.thorns > 2 ? frame.spread * Number(frame.shoots > 1) + stem.stout * (1 + stem.bulge) + guard.thorn * Number(guard.thorns > 0) + 0.1 : 0),
};
