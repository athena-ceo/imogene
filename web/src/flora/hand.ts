// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Plants grown away from the page, for whatever shows them.
import { Hands } from '../creatures/hands';
import type { Flesh } from '../rooted/tissue';
import { bodyOf } from './body';
import BodyWorker from './body.worker?worker';
import type { Plant } from './genome';

/** `plain` is as the body takes it. */
export type Wish = { plant: Plant; plain: number };
export const serveOne = ({ plant, plain }: Wish): Flesh => bodyOf(plant, plain);
let hands: Hands<Wish, Flesh> | undefined;

/** What someone waits for goes `first`. */
export const grownPlant = (plant: Plant, first: boolean, plain = 1): Promise<Flesh> => (hands ??= new Hands(() => new BodyWorker(), serveOne, 2)).ask({ plant, plain }, first);

/** How far around it one has to go, or 0 for what one goes through: round its trunks, and its thorns. */
export const girth = ({ genes: { frame, stem, guard } }: Plant): number =>
  stem.stout > 0.05 || guard.thorns > 2 ? frame.spread * Number(frame.shoots > 1) + stem.stout * (1 + stem.bulge) + guard.thorn * Number(guard.thorns > 0) + 0.1 : 0;
