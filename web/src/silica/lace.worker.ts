// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Grows the skeletons of reefs away from the page, one after the other.
import type { Genome } from './genome';
import { surely } from './grow';
import { type Lace, laced } from './lace';

/** The same skeleton twice: for close by, and for all others. */
export type Grown = { id: number; near: Lace; far: Lace; steps: number };

const here = self as unknown as { onmessage: (e: MessageEvent<{ id: number; look: Genome }>) => void; postMessage: (v: Grown, give: Transferable[]) => void };
here.onmessage = ({ data: { id, look } }) => {
  const k = surely(look);
  const near = laced(k, { rings: 4, sides: 10 });
  const far = laced(k, { rings: 3, sides: 6 });
  here.postMessage({ id, near, far, steps: k.steps }, [near, far].flatMap((l) => Object.values(l).map((a) => a.buffer as ArrayBuffer)));
};
