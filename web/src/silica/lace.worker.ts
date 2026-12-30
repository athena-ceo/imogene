// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Grows the skeletons of reefs away from the page, one after the other.
import type { Form } from './form';
import type { Genome } from './genome';
import { grown } from './grow';
import { type Lace, laced } from './lace';

/** The same skeleton twice: for close by, and for all others. */
export type Grown = { id: number; near: Lace; far: Lace; steps: number };
const LEAST = 25; // tiles, or it did not take
const SURE: Form = ['open', -0.3, ['egg', 0.9, 0.9]];

const here = self as unknown as { onmessage: (e: MessageEvent<{ id: number; look: Genome }>) => void; postMessage: (v: Grown, give: Transferable[]) => void };
here.onmessage = ({ data: { id, look } }) => {
  let k = grown(look);
  if (k.many < LEAST) k = grown({ ...look, form: SURE });
  const near = laced(k, { rings: 4, sides: 10 });
  const far = laced(k, { rings: 3, sides: 6 });
  here.postMessage({ id, near, far, steps: k.steps }, [near, far].flatMap((l) => Object.values(l).map((a) => a.buffer as ArrayBuffer)));
};
